import { prisma } from "@/server/db/prisma";
import { calculateUserScore } from "@/server/score/calculate";
import { forbidden, notFound } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";

type Ctx = { params: Promise<{ userId: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    const { userId } = await context.params;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound();
    if (!user.profilePublic) throw forbidden("Skor pengguna bersifat privat");
    const score = await calculateUserScore(userId);
    return jsonOk({
      userId,
      name: user.name,
      score: score.overall,
      punctuality: score.punctuality,
      consistency: score.consistency,
      disclaimer: "Bukan rating kredit resmi.",
    });
  } catch (error) {
    return jsonError(error);
  }
}
