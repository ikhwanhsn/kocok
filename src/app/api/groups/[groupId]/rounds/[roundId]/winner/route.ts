import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { notFound } from "@/server/http/errors";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

type Ctx = { params: Promise<{ groupId: string; roundId: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    await requireUser();
    const { groupId, roundId } = await context.params;
    const round = await prisma.arisanRound.findFirst({
      where: { id: roundId, groupId },
      include: { winner: { include: { user: true } }, draws: true },
    });
    if (!round) throw notFound("Round tidak ditemukan");
    return jsonOk(
      serializeBigInt({
        roundId: round.id,
        roundNumber: round.roundNumber,
        status: round.status,
        winnerWalletAddress: round.winnerWalletAddress,
        winner: round.winner
          ? {
              id: round.winner.id,
              name: round.winner.user.name,
              avatar: round.winner.user.avatar,
            }
          : null,
        payoutTransactionSignature: round.payoutTransactionSignature,
        draw: round.draws[0] ?? null,
      })
    );
  } catch (error) {
    return jsonError(error);
  }
}
