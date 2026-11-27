import { requireUser } from "@/server/auth/require-user";
import { getDrawStatus } from "@/server/draws/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

type Ctx = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    await requireUser();
    const { groupId } = await context.params;
    return jsonOk(serializeBigInt(await getDrawStatus(groupId)));
  } catch (error) {
    return jsonError(error);
  }
}
