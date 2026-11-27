import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireUser } from "@/server/auth/require-user";
import { jsonError, jsonOk } from "@/server/http/response";
import { mapUser } from "@/server/users/map";
import { calculateUserScore } from "@/server/score/calculate";

const patchSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  profilePublic: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const score = await calculateUserScore(user.id);
    return jsonOk({ ...mapUser(user), skorArisan: score.overall });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = patchSchema.parse(await request.json());
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: body,
    });
    return jsonOk(mapUser(updated));
  } catch (error) {
    return jsonError(error);
  }
}
