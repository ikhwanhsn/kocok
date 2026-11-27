import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { notFound } from "@/server/http/errors";
import { jsonError, jsonOk } from "@/server/http/response";

type Ctx = { params: Promise<{ notificationId: string }> };

export async function PATCH(_request: Request, context: Ctx) {
  try {
    const user = await requireUser();
    const { notificationId } = await context.params;
    const item = await prisma.notification.findFirst({
      where: { id: notificationId, userId: user.id },
    });
    if (!item) throw notFound();
    await prisma.notification.update({
      where: { id: item.id },
      data: { isRead: true },
    });
    return jsonOk({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}
