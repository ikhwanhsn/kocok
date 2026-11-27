import { requireUser } from "@/server/auth/require-user";
import { calculateUserScore } from "@/server/score/calculate";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const score = await calculateUserScore(user.id);
    return jsonOk({
      ...score,
      disclaimer:
        "Skor Arisan mencerminkan konsistensi partisipasi, bukan kelayakan kredit.",
    });
  } catch (error) {
    return jsonError(error);
  }
}
