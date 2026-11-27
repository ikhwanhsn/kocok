import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireUser } from "@/server/auth/require-user";
import { requireOrganizer } from "@/server/groups/service";
import { createNotification } from "@/server/notifications/service";
import { getEnv } from "@/server/env";
import { jsonError, jsonOk } from "@/server/http/response";

const bodySchema = z.object({
  email: z.string().email().optional(),
});

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: Ctx) {
  try {
    const user = await requireUser();
    const { groupId } = await context.params;
    await requireOrganizer(user.id, groupId);
    const body = bodySchema.parse(await request.json().catch(() => ({})));
    const token = crypto.randomUUID();
    const invite = await prisma.invite.create({
      data: {
        groupId,
        senderId: user.id,
        email: body.email,
        token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    if (body.email) {
      const invitee = await prisma.user.findUnique({
        where: { email: body.email },
      });
      if (invitee) {
        await createNotification({
          userId: invitee.id,
          groupId,
          type: "GROUP_INVITE",
          title: "Undangan bergabung",
          message: `${user.name} mengundangmu ke sebuah arisan KOCOK.`,
          actionUrl: `/app/arisan/${groupId}`,
        });
      }
    }

    return jsonOk({
      inviteId: invite.id,
      token: invite.token,
      url: `${getEnv().APP_URL}/app/arisan/${groupId}?invite=${invite.token}`,
    });
  } catch (error) {
    return jsonError(error);
  }
}
