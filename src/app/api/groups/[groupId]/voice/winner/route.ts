import { z } from "zod";
import { requireUser } from "@/server/auth/require-user";
import { getGroupById } from "@/server/groups/service";
import { prisma } from "@/server/db/prisma";
import { notFound } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";
import {
  generateWinnerAnnouncement,
  isElevenLabsConfigured,
} from "@/server/voice/elevenlabs";

const querySchema = z.object({
  roundNumber: z.coerce.number().int().positive().optional(),
});

type Ctx = { params: Promise<{ groupId: string }> };

/** Fetch or regenerate winner TTS for the draw reveal UI. */
export async function GET(request: Request, context: Ctx) {
  try {
    await requireUser();
    const { groupId } = await context.params;
    const group = await getGroupById(groupId);
    const url = new URL(request.url);
    const { roundNumber } = querySchema.parse({
      roundNumber: url.searchParams.get("roundNumber") ?? undefined,
    });

    const round = await prisma.arisanRound.findFirst({
      where: {
        groupId,
        roundNumber: roundNumber ?? group.currentRound,
        status: { in: ["PAYOUT_COMPLETED", "DRAW_SETTLED", "COMPLETED"] },
      },
      include: { winner: { include: { user: true } } },
      orderBy: { roundNumber: "desc" },
    });
    if (!round?.winner) throw notFound("Pemenang belum tersedia");

    const existing = await prisma.notification.findFirst({
      where: {
        groupId,
        userId: round.winner.userId,
        type: "PAYOUT_COMPLETED",
        voiceUrl: { not: null },
      },
      orderBy: { createdAt: "desc" },
    });
    if (existing?.voiceUrl) {
      return jsonOk({
        voiceUrl: existing.voiceUrl,
        text: existing.message,
        cached: true,
      });
    }

    if (!isElevenLabsConfigured()) {
      return jsonOk({
        voiceUrl: null,
        text: `Selamat ${round.winner.user.name}, arisan ${group.name} putaran ${round.roundNumber} jatuh ke kamu!`,
        cached: false,
      });
    }

    const clip = await generateWinnerAnnouncement({
      name: round.winner.user.name,
      group: group.name,
      round: round.roundNumber,
    });
    return jsonOk({ voiceUrl: clip.url, text: clip.text, cached: clip.cached });
  } catch (error) {
    return jsonError(error);
  }
}
