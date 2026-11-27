import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireUser } from "@/server/auth/require-user";
import {
  getGroupById,
  mapGroupToUi,
  requireOrganizer,
} from "@/server/groups/service";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

const patchSchema = z.object({
  description: z.string().min(10).optional(),
  rules: z.array(z.string()).optional(),
  isPublic: z.boolean().optional(),
  location: z.string().optional(),
});

type Ctx = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    await requireUser();
    const { groupId } = await context.params;
    const group = await getGroupById(groupId);
    return jsonOk(serializeBigInt(mapGroupToUi(group)));
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, context: Ctx) {
  try {
    const user = await requireUser();
    const { groupId } = await context.params;
    await requireOrganizer(user.id, groupId);
    const body = patchSchema.parse(await request.json());
    await prisma.arisanGroup.update({ where: { id: groupId }, data: body });
    const group = await getGroupById(groupId);
    return jsonOk(serializeBigInt(mapGroupToUi(group)));
  } catch (error) {
    return jsonError(error);
  }
}
