import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { jsonError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const items = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return jsonOk(
      items.map((n) => ({
        id: n.id,
        type: n.type.toLowerCase(),
        title: n.title,
        message: n.message,
        date: n.createdAt.toISOString(),
        read: n.isRead,
        arisanId: n.groupId ?? undefined,
        actionLabel: n.actionUrl ? "Lihat" : undefined,
        hasVoice: n.hasVoice,
      }))
    );
  } catch (error) {
    return jsonError(error);
  }
}
