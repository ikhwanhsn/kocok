import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { jsonError, jsonOk } from "@/server/http/response";

export async function POST() {
  try {
    const user = await requireUser();
    await prisma.notification.updateMany({
      where: { userId: user.id, isRead: false },
      data: { isRead: true },
    });
    return jsonOk({ success: true });
  } catch (error) {
    return jsonError(error);
  }
}
