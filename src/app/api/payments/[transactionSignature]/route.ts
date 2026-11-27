import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { explorerTxUrl } from "@/server/solana/connection";
import { notFound } from "@/server/http/errors";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

type Ctx = { params: Promise<{ transactionSignature: string }> };

export async function GET(_request: Request, context: Ctx) {
  try {
    await requireUser();
    const { transactionSignature } = await context.params;
    const contribution = await prisma.contribution.findUnique({
      where: { transactionSignature },
      include: { group: true, member: { include: { user: true } } },
    });
    if (!contribution) throw notFound("Pembayaran tidak ditemukan");
    return jsonOk(
      serializeBigInt({
        ...contribution,
        explorerUrl: explorerTxUrl(transactionSignature),
      })
    );
  } catch (error) {
    return jsonError(error);
  }
}
