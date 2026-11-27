import { z } from "zod";
import { requireWalletUser } from "@/server/auth/require-user";
import { getGroupById, joinGroup, mapGroupToUi } from "@/server/groups/service";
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
    const result = await joinGroup(user, groupId, body);
    const group = await getGroupById(groupId);
    return jsonOk({
      success: true,
      message: "Berhasil bergabung",
      signature: result.signature,
      explorerUrl: result.explorerUrl,
      group: serializeBigInt(mapGroupToUi(group)),
    });
  } catch (error) {
    return jsonError(error);
  }
}
