export type PaymentStatus = "paid" | "pending" | "overdue";

export interface Payment {
  id: string;
  arisanId: string;
  arisanName: string;
  period: number;
  /** USDC base units as string */
  amount: string | number;
  dueDate: string;
  paidDate?: string;
  status: PaymentStatus;
  reference?: string;
  explorerUrl?: string;
  display?: string;
  approxIdr?: string;
}

export interface PaymentSummary {
  totalPaid: string | number;
  outstanding: string | number;
  upcoming: string | number;
  upcomingCount: number;
  display?: {
    totalPaid: string;
    outstanding: string;
    upcoming: string;
    totalPaidApproxIdr?: string;
    outstandingApproxIdr?: string;
    upcomingApproxIdr?: string;
  };
}
