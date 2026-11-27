import { requireWalletUser } from "@/server/auth/require-user";
import { requestDraw } from "@/server/draws/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(_request: Request, context: Ctx) {
  try {
    const user = await requireWalletUser();
    const { groupId } = await context.params;
    const result = await requestDraw(user, groupId);
    return jsonOk(serializeBigInt(result));
  } catch (error) {
    return jsonError(error);
  }
}
