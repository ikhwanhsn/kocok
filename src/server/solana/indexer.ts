import { prisma } from "@/server/db/prisma";
import { getConnection, getProgramId } from "./connection";
import { writeAuditLog } from "@/server/audit/log";

/**
 * Idempotent event sync skeleton.
 * When the program is deployed, parse logs/events and upsert DB rows.
 */
export async function runIndexerTick(): Promise<{
  processed: number;
  skipped: number;
  reason?: string;
}> {
  const programId = getProgramId();
  if (!programId) {
    return {
      processed: 0,
      skipped: 0,
      reason: "KOCOK_PROGRAM_ID not deployed — indexer idle",
    };
  }

  const connection = getConnection();
  const cursor = await prisma.syncCursor.upsert({
    where: { source: "kocok_program_events" },
    create: { source: "kocok_program_events", lastSlot: 0n },
    update: {},
  });

  const signatures = await connection.getSignaturesForAddress(programId, {
    limit: 25,
  });

  let processed = 0;
  let skipped = 0;

  for (const sig of signatures) {
    const existing = await prisma.processedEvent.findUnique({
      where: {
        transactionSignature_eventType: {
          transactionSignature: sig.signature,
          eventType: "raw_signature",
        },
      },
    });
    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.processedEvent.create({
      data: {
        transactionSignature: sig.signature,
        eventType: "raw_signature",
        slot: BigInt(sig.slot),
        payload: {
          err: sig.err,
          memo: sig.memo,
        },
      },
    });
    processed += 1;
  }

  if (signatures[0]) {
    await prisma.syncCursor.update({
      where: { id: cursor.id },
      data: {
        lastSlot: BigInt(signatures[0].slot),
        lastSignature: signatures[0].signature,
      },
    });
  }

  await writeAuditLog({
    action: "INDEXER_TICK",
    metadata: { processed, skipped },
  });

  return { processed, skipped };
}
