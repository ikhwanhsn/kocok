import { DrawStatus, RoundStatus } from "@prisma/client";
import type { User } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import {
  getGroupById,
  requireOrganizer,
  requireActiveMember,
} from "@/server/groups/service";
import { writeAuditLog } from "@/server/audit/log";
import { createNotification } from "@/server/notifications/service";
import { isSwitchboardConfigured } from "@/server/env";
import { badRequest } from "@/server/http/errors";
import type { RandomnessProvider } from "@/server/solana/randomness/provider";
import { SwitchboardRandomnessProvider } from "@/server/solana/randomness/switchboard";
import { RotationRandomnessProvider } from "@/server/solana/randomness/rotation";
import {
  verifyDrawSettledTransaction,
  verifyPayoutCompletedTransaction,
} from "@/server/solana/verify-tx";
import { upsertUserScore } from "@/server/score/calculate";
import { broadcastGroupUpdated } from "@/server/realtime/broadcast";

function getRandomnessProvider(): RandomnessProvider {
  if (isSwitchboardConfigured()) {
    return new SwitchboardRandomnessProvider();
  }
  // Rotation is the default (matches on-chain settle_draw turn_order).
  return new RotationRandomnessProvider();
}

export async function requestDraw(user: User, groupId: string) {
  await requireOrganizer(user.id, groupId);
  const group = await getGroupById(groupId);
  const round = group.rounds.find((r) => r.roundNumber === group.currentRound);
  if (!round) throw badRequest("Round tidak ditemukan");

  const activeMembers = group.members.filter((m) => m.status === "ACTIVE");
  const confirmed = group.contributions.filter(
    (c) =>
      c.roundNumber === group.currentRound && c.status === "CONFIRMED"
  );
  if (confirmed.length < activeMembers.length) {
    throw badRequest(
      `Semua anggota aktif harus membayar sebelum undian (${confirmed.length}/${activeMembers.length})`
    );
  }

  if (
    round.status === RoundStatus.DRAW_REQUESTED ||
    round.status === RoundStatus.WAITING_RANDOMNESS ||
    round.status === RoundStatus.DRAW_SETTLED ||
    round.status === RoundStatus.PAYOUT_COMPLETED
  ) {
    throw badRequest("Undian untuk round ini sudah diproses atau sedang berjalan");
  }

  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }

  const provider = getRandomnessProvider();
  const readiness = await provider.checkConfigured();
  if (!readiness.ok) {
    throw badRequest(
      `Provider undian belum siap: ${readiness.reason ?? "unknown"}`
    );
  }

  const request = await provider.requestRandomness({
    groupId,
    roundNumber: group.currentRound,
    eligibleWallets: activeMembers
      .filter((m) => !m.hasWon)
      .map((m) => m.walletAddress),
  });

  const draw = await prisma.drawRecord.create({
    data: {
      groupId,
      roundId: round.id,
      randomnessProvider: provider.name,
      randomnessRequestId: request.requestId,
      randomnessAccount: request.randomnessAccount,
      status: DrawStatus.REQUESTED,
    },
  });

  await prisma.arisanRound.update({
    where: { id: round.id },
    data: {
      status: RoundStatus.CONTRIBUTIONS_COMPLETE,
      drawRequestId: request.requestId,
      drawStartedAt: new Date(),
      totalCollected: group.contributionAmount * BigInt(confirmed.length),
    },
  });

  await writeAuditLog({
    action: "DRAW_REQUESTED",
    actorId: user.id,
    groupId,
    metadata: { drawId: draw.id, requestId: request.requestId, provider: provider.name },
  });

  for (const m of activeMembers) {
    await createNotification({
      userId: m.userId,
      groupId,
      type: "DRAW_REQUESTED",
      title: "Undian diminta",
      message: `Pengundian round ${group.currentRound} untuk ${group.name} siap di-settle on-chain (provider: ${provider.name}).`,
      hasVoice: true,
    });
  }

  return {
    draw,
    request,
    blocker: request.blocker ?? null,
    instruction: "settle_draw",
    onChainGroupAddress: group.onChainGroupAddress,
  };
}

export async function settleDraw(
  user: User,
  groupId: string,
  input: { signature: string }
) {
  await requireActiveMember(user.id, groupId);
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  const group = await getGroupById(groupId);
  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }

  const round = group.rounds.find((r) => r.roundNumber === group.currentRound);
  if (!round) throw badRequest("Round tidak ditemukan");

  const verified = await verifyDrawSettledTransaction({
    signature: input.signature,
    signerWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
    round: group.currentRound,
  });

  const existing = await prisma.drawRecord.findFirst({
    where: { transactionSignature: input.signature },
  });
  if (existing) {
    await broadcastGroupUpdated(groupId);
    return { draw: existing, verified, idempotent: true as const };
  }

  const winnerMember = group.members.find(
    (m) => m.walletAddress === verified.winner
  );

  // Only reuse an existing draw when it belongs to the current round.
  const drawForRound =
    group.draws.find((d) => d.roundId === round.id) ?? null;

  const draw =
    drawForRound ??
    (await prisma.drawRecord.create({
      data: {
        groupId,
        roundId: round.id,
        randomnessProvider: getRandomnessProvider().name,
        status: DrawStatus.SETTLED,
        winnerWalletAddress: verified.winner,
        transactionSignature: input.signature,
      },
    }));

  const updatedDraw = await prisma.drawRecord.update({
    where: { id: draw.id },
    data: {
      status: DrawStatus.SETTLED,
      winnerWalletAddress: verified.winner,
      transactionSignature: input.signature,
      roundId: round.id,
    },
  });

  await prisma.arisanRound.update({
    where: { id: round.id },
    data: {
      status: RoundStatus.DRAW_SETTLED,
      winnerId: winnerMember?.id,
      winnerWalletAddress: verified.winner,
    },
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "DrawSettled",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "DrawSettled",
      slot: verified.slot,
      payload: { winner: verified.winner, round: verified.round },
    },
    update: { slot: verified.slot },
  });

  await writeAuditLog({
    action: "DRAW_SETTLED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      winner: verified.winner,
      slot: verified.slot.toString(),
    },
  });

  for (const m of group.members.filter((x) => x.status === "ACTIVE")) {
    await createNotification({
      userId: m.userId,
      groupId,
      type: "DRAW_ANNOUNCEMENT",
      title: "Hasil undian",
      message: `Pemenang round ${group.currentRound}: ${
        winnerMember?.user.name ?? verified.winner
      }.`,
      hasVoice: true,
    });
  }

  await broadcastGroupUpdated(groupId);

  return { draw: updatedDraw, verified, idempotent: false as const };
}

export async function confirmPayout(
  user: User,
  groupId: string,
  input: { signature: string }
) {
  await requireActiveMember(user.id, groupId);
  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }

  const group = await getGroupById(groupId);
  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }

  const round = group.rounds.find((r) => r.roundNumber === group.currentRound);
  if (!round) throw badRequest("Round tidak ditemukan");

  const verified = await verifyPayoutCompletedTransaction({
    signature: input.signature,
    signerWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
    round: group.currentRound,
    expectedWinner: round.winnerWalletAddress ?? undefined,
  });

  if (round.payoutTransactionSignature === input.signature) {
    await broadcastGroupUpdated(groupId);
    return { round, verified, idempotent: true as const };
  }

  const winnerMember = group.members.find(
    (m) => m.walletAddress === verified.winner
  );

  const updatedRound = await prisma.arisanRound.update({
    where: { id: round.id },
    data: {
      status: RoundStatus.PAYOUT_COMPLETED,
      payoutTransactionSignature: input.signature,
      winnerId: winnerMember?.id ?? round.winnerId,
      winnerWalletAddress: verified.winner,
      completedAt: new Date(),
    },
  });

  if (winnerMember) {
    await prisma.arisanMember.update({
      where: { id: winnerMember.id },
      data: {
        hasWon: true,
        wonRound: group.currentRound,
      },
    });
    await upsertUserScore(winnerMember.userId);
  }

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "PayoutCompleted",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "PayoutCompleted",
      slot: verified.slot,
      payload: {
        winner: verified.winner,
        amount: verified.amount,
        round: verified.round,
      },
    },
    update: { slot: verified.slot },
  });

  await writeAuditLog({
    action: "PAYOUT_COMPLETED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      winner: verified.winner,
      amount: verified.amount,
      slot: verified.slot.toString(),
    },
  });

  for (const m of group.members.filter((x) => x.status === "ACTIVE")) {
    await createNotification({
      userId: m.userId,
      groupId,
      type: "PAYOUT_COMPLETED",
      title: "Payout selesai",
      message: `Payout round ${group.currentRound} untuk ${group.name} telah diverifikasi on-chain.`,
    });
  }

  await broadcastGroupUpdated(groupId);

  return { round: updatedRound, verified, idempotent: false as const };
}

export async function getDrawStatus(groupId: string) {
  const group = await getGroupById(groupId);
  const round = group.rounds.find((r) => r.roundNumber === group.currentRound);
  const latestDraw = group.draws[0] ?? null;
  const provider = getRandomnessProvider();
  return {
    groupId,
    roundNumber: group.currentRound,
    roundStatus: round?.status ?? null,
    draw: latestDraw,
    provider: provider.name,
    switchboardConfigured: isSwitchboardConfigured(),
  };
}
