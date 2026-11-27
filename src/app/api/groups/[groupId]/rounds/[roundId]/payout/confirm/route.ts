import { z } from "zod";
import { requireWalletUser } from "@/server/auth/require-user";
import { confirmPayout } from "@/server/draws/payout";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

const bodySchema = z.object({
  signature: z.string().min(32),
});

type Ctx = { params: Promise<{ groupId: string; roundId: string }> };

export async function POST(request: Request, context: Ctx) {
  try {
    const user = await requireWalletUser();
    const { groupId, roundId } = await context.params;
    const body = bodySchema.parse(await request.json());
    const result = await confirmPayout(user, groupId, {
      roundId,
      signature: body.signature,
    });
    return jsonOk(serializeBigInt(result));
  } catch (error) {
    return jsonError(error);
  }
}
