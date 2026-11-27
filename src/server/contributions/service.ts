import { ContributionStatus, RoundStatus } from "@prisma/client";
import type { User } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { writeAuditLog } from "@/server/audit/log";
import { createNotification } from "@/server/notifications/service";
import { requireActiveMember, getGroupById } from "@/server/groups/service";
import { verifyContributionTransaction } from "@/server/solana/verify-tx";
import { getProgramId } from "@/server/solana/connection";
import { badRequest, conflict } from "@/server/http/errors";
import { upsertUserScore } from "@/server/score/calculate";
import { broadcastGroupUpdated } from "@/server/realtime/broadcast";

export async function prepareContribution(user: User, groupId: string) {
  const member = await requireActiveMember(user.id, groupId);
  const group = await getGroupById(groupId);
  const round = group.rounds.find((r) => r.roundNumber === group.currentRound);
  if (!round) throw badRequest("Round aktif tidak ditemukan");
  if (
    round.status !== RoundStatus.OPEN &&
    round.status !== RoundStatus.COLLECTING
  ) {
    throw badRequest("Round tidak menerima kontribusi");
  }

  const existing = await prisma.contribution.findUnique({
    where: {
      memberId_roundNumber: {
        memberId: member.id,
        roundNumber: group.currentRound,
      },
    },
  });
  if (existing?.status === ContributionStatus.CONFIRMED) {
    throw conflict("Kontribusi untuk round ini sudah dikonfirmasi");
  }

  const contribution =
    existing ??
    (await prisma.contribution.create({
      data: {
        groupId,
        memberId: member.id,
        roundNumber: group.currentRound,
        amount: group.contributionAmount,
        status: ContributionStatus.PENDING,
      },
    }));

  await writeAuditLog({
    action: "CONTRIBUTION_PREPARED",
    actorId: user.id,
    groupId,
    metadata: { contributionId: contribution.id, round: group.currentRound },
  });

  return {
    contributionId: contribution.id,
    groupId,
    roundNumber: group.currentRound,
    amount: group.contributionAmount.toString(),
    tokenMint: group.tokenMint,
    memberWallet: member.walletAddress,
    vaultAddress: group.onChainVaultAddress,
    onChainGroupAddress: group.onChainGroupAddress,
    programId: getProgramId()?.toBase58() ?? null,
    instruction: "deposit_contribution",
    note:
      getProgramId() == null
        ? "Program belum di-deploy. Setelah deploy, gunakan instruction deposit_contribution."
        : "Bangunkan transaksi deposit_contribution lalu kirim signature ke /confirm.",
  };
}

export async function confirmContribution(
  user: User,
  groupId: string,
  input: { signature: string; roundNumber?: number }
) {
  const member = await requireActiveMember(user.id, groupId);
  const group = await getGroupById(groupId);
  const roundNumber = input.roundNumber ?? group.currentRound;

  const duplicate = await prisma.contribution.findFirst({
    where: { transactionSignature: input.signature },
  });
  if (duplicate) {
    await broadcastGroupUpdated(groupId);
    return duplicate; // idempotent
  }

  if (!user.walletAddress) {
    throw badRequest("Hubungkan Phantom/Solflare dulu");
  }
  if (!group.onChainGroupAddress) {
    throw badRequest("Grup belum punya alamat on-chain");
  }

  const verified = await verifyContributionTransaction({
    signature: input.signature,
    memberWallet: user.walletAddress,
    groupPda: group.onChainGroupAddress,
    round: roundNumber,
    expectedMint: group.tokenMint,
    minAmount: group.contributionAmount,
  });

  await prisma.processedEvent.upsert({
    where: {
      transactionSignature_eventType: {
        transactionSignature: input.signature,
        eventType: "ContributionDeposited",
      },
    },
    create: {
      transactionSignature: input.signature,
      eventType: "ContributionDeposited",
      slot: verified.slot,
      payload: verified.event,
    },
    update: { slot: verified.slot, payload: verified.event },
  });

  const contribution = await prisma.contribution.upsert({
    where: {
      memberId_roundNumber: { memberId: member.id, roundNumber },
    },
    create: {
      groupId,
      memberId: member.id,
      roundNumber,
      amount: group.contributionAmount,
      transactionSignature: input.signature,
      status: ContributionStatus.CONFIRMED,
      paidAt: new Date(),
    },
    update: {
      transactionSignature: input.signature,
      status: ContributionStatus.CONFIRMED,
      paidAt: new Date(),
      amount: group.contributionAmount,
    },
  });

  const round = await prisma.arisanRound.findUnique({
    where: { groupId_roundNumber: { groupId, roundNumber } },
  });
  if (round) {
    const confirmed = await prisma.contribution.count({
      where: {
        groupId,
        roundNumber,
        status: ContributionStatus.CONFIRMED,
      },
    });
    const activeMembers = await prisma.arisanMember.count({
      where: { groupId, status: "ACTIVE" },
    });
    const totalCollected =
      group.contributionAmount * BigInt(confirmed);

    await prisma.arisanRound.update({
      where: { id: round.id },
      data: {
        totalCollected,
        status:
          confirmed >= activeMembers
            ? RoundStatus.CONTRIBUTIONS_COMPLETE
            : RoundStatus.COLLECTING,
      },
    });
  }

  await writeAuditLog({
    action: "CONTRIBUTION_CONFIRMED",
    actorId: user.id,
    groupId,
    metadata: {
      signature: input.signature,
      roundNumber,
      slot: verified.slot.toString(),
      amount: verified.event.amount,
    },
  });

  await createNotification({
    userId: user.id,
    groupId,
    type: "CONTRIBUTION_CONFIRM",
    title: "Kontribusi dikonfirmasi",
    message: `Pembayaran round ${roundNumber} untuk ${group.name} telah diverifikasi on-chain.`,
  });

  await upsertUserScore(user.id);

  await broadcastGroupUpdated(groupId);

  return contribution;
}
