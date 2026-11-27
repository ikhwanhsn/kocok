import { z } from "zod";
import { requireWalletUser } from "@/server/auth/require-user";
import {
  getGroupById,
  mapGroupToUi,
  startGroupOnChain,
} from "@/server/groups/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

const bodySchema = z.object({
  signature: z.string().min(32),
});

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: Ctx) {
  try {
    const user = await requireWalletUser();
    const { groupId } = await context.params;
    const body = bodySchema.parse(await request.json());
    const result = await startGroupOnChain(user, groupId, body);
    const group = await getGroupById(groupId);
    return jsonOk(
      serializeBigInt({
        ...result,
        group: mapGroupToUi(group),
      })
    );
  } catch (error) {
    return jsonError(error);
  }
}
