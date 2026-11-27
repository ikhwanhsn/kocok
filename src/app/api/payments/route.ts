import { requireUser } from "@/server/auth/require-user";
import { prisma } from "@/server/db/prisma";
import { formatApproxIdr, formatUsdc } from "@/lib/formatters/usdc";
import { jsonError, jsonOk, serializeBigInt } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireUser();
    const memberships = await prisma.arisanMember.findMany({
      where: { userId: user.id, status: "ACTIVE" },
      include: {
        group: true,
        contributions: true,
      },
    });

    const payments = memberships.flatMap((m) => {
      const round = m.group.currentRound;
      const contrib = m.contributions.find((c) => c.roundNumber === round);
      const status =
        contrib?.status === "CONFIRMED"
          ? "paid"
          : contrib?.status === "FAILED"
            ? "overdue"
            : "pending";
      const amount = m.group.contributionAmount.toString();
      return [
        {
          id: contrib?.id ?? `due-${m.groupId}-${round}`,
          arisanId: m.groupId,
          arisanName: m.group.name,
          period: round,
          amount,
          display: formatUsdc(m.group.contributionAmount),
          approxIdr: formatApproxIdr(m.group.contributionAmount),
          dueDate: (m.group.nextDrawDate ?? m.group.startDate)
            .toISOString()
            .slice(0, 10),
          paidDate: contrib?.paidAt?.toISOString().slice(0, 10),
          status,
          reference: contrib?.transactionSignature,
        },
      ];
    });

    const sumBase = (list: typeof payments) =>
      list.reduce((s, p) => s + BigInt(p.amount), 0n);

    const paid = payments.filter((p) => p.status === "paid");
    const unpaid = payments.filter((p) => p.status !== "paid");
    const pending = payments.filter((p) => p.status === "pending");
    const totalPaid = sumBase(paid);
    const outstanding = sumBase(unpaid);
    const upcoming = sumBase(pending);

    const summary = {
      totalPaid: totalPaid.toString(),
      outstanding: outstanding.toString(),
      upcoming: upcoming.toString(),
      upcomingCount: pending.length,
      display: {
        totalPaid: formatUsdc(totalPaid),
        outstanding: formatUsdc(outstanding),
        upcoming: formatUsdc(upcoming),
        totalPaidApproxIdr: formatApproxIdr(totalPaid),
        outstandingApproxIdr: formatApproxIdr(outstanding),
        upcomingApproxIdr: formatApproxIdr(upcoming),
      },
    };

    return jsonOk(serializeBigInt({ payments, summary }));
  } catch (error) {
    return jsonError(error);
  }
}
