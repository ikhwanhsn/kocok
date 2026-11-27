import { getEnv } from "@/server/env";
import { prisma } from "@/server/db/prisma";
import { createNotification } from "@/server/notifications/service";
import { unauthorized } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";
import { secureCompare } from "@/server/http/secure-compare";
import {
  generateUnpaidReminderClip,
  isElevenLabsConfigured,
} from "@/server/voice/elevenlabs";

export async function POST(request: Request) {
  try {
    const secret = request.headers.get("x-cron-secret");
    if (!secureCompare(secret, getEnv().CRON_SECRET)) {
      throw unauthorized("Cron secret invalid");
    }

    const groups = await prisma.arisanGroup.findMany({
      where: { status: { in: ["OPEN", "ACTIVE"] } },
      include: {
        members: {
          where: { status: "ACTIVE" },
          include: { user: true },
        },
        contributions: true,
      },
    });

    let sent = 0;
    let voiceClips = 0;
    const withVoice =
      request.headers.get("x-include-voice") === "1" ||
      new URL(request.url).searchParams.get("voice") === "1";

    for (const group of groups) {
      for (const member of group.members) {
        const paid = group.contributions.some(
          (c) =>
            c.memberId === member.id &&
            c.roundNumber === group.currentRound &&
            c.status === "CONFIRMED"
        );
        if (paid) continue;

        let voiceUrl: string | null = null;
        if (withVoice && isElevenLabsConfigured()) {
          try {
            const clip = await generateUnpaidReminderClip({
              name: member.user.name,
              group: group.name,
              round: group.currentRound,
            });
            voiceUrl = clip.url;
            voiceClips += 1;
          } catch {
            voiceUrl = null;
          }
        }

        await createNotification({
          userId: member.userId,
          groupId: group.id,
          type: "PAYMENT_REMINDER",
          title: "Pengingat pembayaran",
          message: `Iuran ${group.name} round ${group.currentRound} belum dikonfirmasi.`,
          actionUrl: `/app/payments`,
          hasVoice: Boolean(voiceUrl),
          voiceUrl,
        });
        sent += 1;
      }
    }

    return jsonOk({ sent, voiceClips });
  } catch (error) {
    return jsonError(error);
  }
}
