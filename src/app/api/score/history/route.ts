import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const history = await prisma.scoreHistory.findMany({
      where: { userId: user.id },
      orderBy: { recordedAt: "asc" },
      take: 24,
    });
    return jsonOk(
      history.map((h) => ({
        month: h.recordedAt.toISOString().slice(0, 7),
        score: h.score,
        recordedAt: h.recordedAt.toISOString(),
      }))
    );
  } catch (error) {
    return jsonError(error);
  }
}
