import { requireWalletUser } from "@/server/auth/require-user";
import { prepareContribution } from "@/server/contributions/service";
import { jsonError, jsonOk } from "@/server/http/response";

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(_request: Request, context: Ctx) {
  try {
    const user = await requireWalletUser();
    const { groupId } = await context.params;
    const prepared = await prepareContribution(user, groupId);
    return jsonOk(prepared);
  } catch (error) {
    return jsonError(error);
  }
}
