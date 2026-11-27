import { prisma } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";

export async function writeAuditLog(input: {
  action: string;
  actorId?: string | null;
  groupId?: string | null;
  metadata?: Prisma.InputJsonValue;
}) {
  await prisma.auditLog.create({
    data: {
      action: input.action,
      actorId: input.actorId ?? null,
      groupId: input.groupId ?? null,
      metadata: input.metadata,
    },
  });
}
