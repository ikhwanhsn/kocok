import { payments, paymentSummary } from "@/lib/mock-data/payments";
import type { Payment, PaymentSummary } from "@/types/payment";
import type { PaymentService } from "./payment.interface";

const PAID_KEY = "kocok_paid_payments";

function delay(ms = 500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getPaidIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PAID_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function markPaid(id: string) {
  if (typeof window === "undefined") return;
  const ids = getPaidIds();
  if (!ids.includes(id)) {
    ids.push(id);
    localStorage.setItem(PAID_KEY, JSON.stringify(ids));
  }
}

export const paymentMockService: PaymentService = {
  async list(): Promise<Payment[]> {
    await delay(200);
    const paidIds = getPaidIds();
    return payments.map((p) =>
      paidIds.includes(p.id)
        ? {
            ...p,
            status: "paid" as const,
            paidDate: new Date().toISOString().slice(0, 10),
            reference: p.reference ?? `TRX-KOCOK-DEMO-${p.id}`,
          }
        : p
    );
  },

  async getSummary(): Promise<PaymentSummary> {
    await delay(200);
    return paymentSummary;
  },

  async pay(paymentId: string): Promise<Payment> {
    await delay(1200);
    markPaid(paymentId);
    const payment = payments.find((p) => p.id === paymentId);
    if (!payment) throw new Error("Pembayaran tidak ditemukan");
    return {
      ...payment,
      status: "paid",
      paidDate: new Date().toISOString().slice(0, 10),
      reference: `TRX-KOCOK-DEMO-${Date.now()}`,
    };
  },
};
