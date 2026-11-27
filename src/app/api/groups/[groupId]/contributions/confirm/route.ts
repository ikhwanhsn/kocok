import { z } from "zod";
import { requireWalletUser } from "@/server/auth/require-user";
import { confirmContribution } from "@/server/contributions/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

const bodySchema = z.object({
  signature: z.string().min(32),
  roundNumber: z.number().int().positive().optional(),
});

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: Ctx) {
  try {
    const user = await requireWalletUser();
    const { groupId } = await context.params;
    const body = bodySchema.parse(await request.json());
    const contribution = await confirmContribution(user, groupId, body);
    return jsonOk(serializeBigInt(contribution));
  } catch (error) {
    return jsonError(error);
  }
}
