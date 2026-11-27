import type { Payment, PaymentSummary } from "@/types/payment";

export interface PaymentService {
  list(): Promise<Payment[]>;
  getSummary(): Promise<PaymentSummary>;
  pay(paymentId: string): Promise<Payment>;
}
