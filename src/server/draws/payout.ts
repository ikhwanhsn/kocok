import { RoundStatus } from "@prisma/client";
import type { User } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { requireOrganizer, getGroupById } from "@/server/groups/service";
import { writeAuditLog } from "@/server/audit/log";
import { createNotification } from "@/server/notifications/service";
import { badRequest, conflict, notFound } from "@/server/http/errors";
import {
  generateWinnerAnnouncement,
  isElevenLabsConfigured,
} from "@/server/voice/elevenlabs";

/**
 * Confirm an on-chain payout and optionally generate Indonesian TTS for the winner.
 */
export async function confirmPayout(
  user: User,
  groupId: string,
  input: { roundId: string; signature: string }
) {
  await requireOrganizer(user.id, groupId);
  const group = await getGroupById(groupId);

  const round = await prisma.arisanRound.findFirst({
    where: { id: input.roundId, groupId },
    include: {
      winner: { include: { user: true } },
    },
  });
  if (!round) throw notFound("Round tidak ditemukan");

  if (round.payoutTransactionSignature === input.signature) {
    return { round, voiceUrl: null as string | null, idempotent: true };
  }

  if (
    round.status !== RoundStatus.DRAW_SETTLED &&
    round.status !== RoundStatus.PAYOUT_COMPLETED
  ) {
    throw badRequest(
      "Round belum siap untuk payout (butuh status DRAW_SETTLED)."
    );
  }

  const taken = await prisma.arisanRound.findFirst({
    where: {
      payoutTransactionSignature: input.signature,
      NOT: { id: round.id },
    },
  });
  if (taken) throw conflict("Signature payout sudah dipakai round lain");

  const updated = await prisma.arisanRound.update({
    where: { id: round.id },
    data: {
      payoutTransactionSignature: input.signature,
      status: RoundStatus.PAYOUT_COMPLETED,
      completedAt: new Date(),
    },
    include: {
      winner: { include: { user: true } },
    },
  });

  await writeAuditLog({
    action: "PAYOUT_CONFIRMED",
    actorId: user.id,
    groupId,
    metadata: {
      roundId: round.id,
      signature: input.signature,
      winnerId: updated.winnerId,
    },
  });

  let voiceUrl: string | null = null;
  const winnerName = updated.winner?.user.name ?? "pemenang";

  if (isElevenLabsConfigured() && updated.winner) {
    try {
      const clip = await generateWinnerAnnouncement({
        name: winnerName,
        group: group.name,
        round: updated.roundNumber,
      });
      voiceUrl = clip.url;
    } catch {
      voiceUrl = null;
    }
  }

  if (updated.winner) {
    await createNotification({
      userId: updated.winner.userId,
      groupId,
      type: "PAYOUT_COMPLETED",
      title: "Payout selesai",
      message: `Selamat ${winnerName}! Arisan ${group.name} putaran ${updated.roundNumber} telah dibayarkan.`,
      hasVoice: Boolean(voiceUrl),
      actionUrl: `/app/arisan/${groupId}/draw`,
      voiceUrl,
    });
  }

  return { round: updated, voiceUrl, idempotent: false };
}
