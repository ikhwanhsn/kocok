import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { explorerTxUrl } from "@/server/solana/connection";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const contributions = await prisma.contribution.findMany({
      where: { member: { userId: user.id } },
      include: { group: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return jsonOk(
      serializeBigInt(
        contributions.map((c) => ({
          id: c.id,
          groupId: c.groupId,
          groupName: c.group.name,
          roundNumber: c.roundNumber,
          amount: c.amount.toString(),
          status: c.status,
          signature: c.transactionSignature,
          explorerUrl: c.transactionSignature
            ? explorerTxUrl(c.transactionSignature)
            : null,
          paidAt: c.paidAt,
        }))
      )
    );
  } catch (error) {
    return jsonError(error);
  }
}
