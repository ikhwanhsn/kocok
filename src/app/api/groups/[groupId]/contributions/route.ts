import { requireUser } from "@/server/auth/require-user";
import { getGroupById, mapGroupToUi } from "@/server/groups/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

type Ctx = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    await requireUser();
    const { groupId } = await context.params;
    const group = await getGroupById(groupId);
    return jsonOk(serializeBigInt(mapGroupToUi(group).contributions));
  } catch (error) {
    return jsonError(error);
  }
}
