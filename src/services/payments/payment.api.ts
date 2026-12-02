import { PublicKey } from "@solana/web3.js";
import { apiFetch } from "@/lib/api-client";
import {
  depositContribution,
  explorerTxUrl,
  getClientConnection,
  getClientUsdcMint,
  requireProgramSigner,
} from "@/lib/solana";
import type { Payment, PaymentSummary } from "@/types/payment";
import type { PaymentService } from "./payment.interface";
import { t } from "@/i18n";

type PaymentsPayload = { payments: Payment[]; summary: PaymentSummary };

export const paymentApiService: PaymentService = {
  async list(): Promise<Payment[]> {
    const data = await apiFetch<PaymentsPayload>("/api/payments");
    return data.payments;
  },

  async getSummary(): Promise<PaymentSummary> {
    const data = await apiFetch<PaymentsPayload>("/api/payments");
    return data.summary;
  },

  async pay(paymentId: string): Promise<Payment> {
    const groupId = paymentId.startsWith("due-")
      ? paymentId.split("-")[1]
      : undefined;

    let resolvedGroupId = groupId;
    let listItem: Payment | undefined;
    if (!resolvedGroupId) {
      const list = await this.list();
      listItem = list.find((p) => p.id === paymentId);
      resolvedGroupId = listItem?.arisanId;
    }
    if (!resolvedGroupId) {
      throw new Error(t("Payment group not found", "Grup pembayaran tidak ditemukan"));
    }

    // Link Phantom/Solflare before prepare so requireWalletUser succeeds.
    const signer = await requireProgramSigner();

    const prepared = await apiFetch<{
      contributionId: string;
      groupId: string;
      roundNumber: number;
      amount: string;
      tokenMint: string | null;
      onChainGroupAddress: string | null;
      note: string;
    }>(`/api/groups/${resolvedGroupId}/contributions/prepare`, {
      method: "POST",
    });

    if (!prepared.onChainGroupAddress) {
      throw new Error(t("This group has no on-chain address yet", "Grup belum punya alamat on-chain"));
    }

    const connection = getClientConnection();
    const tokenMint = prepared.tokenMint
      ? new PublicKey(prepared.tokenMint)
      : getClientUsdcMint();

    const sent = await depositContribution(connection, signer, {
      groupPda: new PublicKey(prepared.onChainGroupAddress),
      tokenMint,
      round: prepared.roundNumber,
    });

    await apiFetch(`/api/groups/${resolvedGroupId}/contributions/confirm`, {
      method: "POST",
      body: JSON.stringify({
        signature: sent.signature,
        roundNumber: prepared.roundNumber,
      }),
    });

    const explorerUrl = explorerTxUrl(sent.signature);
    const refreshed = (await this.list()).find(
      (p) =>
        p.id === paymentId ||
        (p.arisanId === resolvedGroupId && p.period === prepared.roundNumber)
    );

    if (refreshed) {
      return {
        ...refreshed,
        status: "paid",
        reference: sent.signature,
        explorerUrl,
      };
    }

    return {
      id: prepared.contributionId,
      arisanId: resolvedGroupId,
      arisanName: listItem?.arisanName ?? "",
      period: prepared.roundNumber,
      amount: prepared.amount,
      dueDate: listItem?.dueDate ?? new Date().toISOString().slice(0, 10),
      status: "paid",
      paidDate: new Date().toISOString().slice(0, 10),
      reference: sent.signature,
      explorerUrl,
    };
  },
};

export async function confirmPayment(groupId: string, signature: string) {
  return apiFetch(`/api/groups/${groupId}/contributions/confirm`, {
    method: "POST",
    body: JSON.stringify({ signature }),
  });
}
