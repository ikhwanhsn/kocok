"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Loader2,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatUsdc } from "@/lib/formatters/usdc";
import { formatDateShort } from "@/lib/formatters/date";
import { paymentService } from "@/services";
import type { Payment, PaymentSummary } from "@/types/payment";
import { t } from "@/i18n";

type PayStep = "detail" | "confirm" | "loading" | "success";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Payment | null>(null);
  const [payStep, setPayStep] = useState<PayStep>("detail");
  const [modalOpen, setModalOpen] = useState(false);
  const [paidExplorerUrl, setPaidExplorerUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [list, sum] = await Promise.all([
      paymentService.list(),
      paymentService.getSummary(),
    ]);
    setPayments(list);
    setSummary(sum);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [list, sum] = await Promise.all([
          paymentService.list(),
          paymentService.getSummary(),
        ]);
        if (cancelled) return;
        setPayments(list);
        setSummary(sum);
      } catch {
        if (!cancelled) toast.error(t("Couldn't load payments.", "Gagal memuat data pembayaran."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openDetail = (payment: Payment) => {
    setSelected(payment);
    setPayStep("detail");
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSelected(null);
    setPayStep("detail");
    setPaidExplorerUrl(null);
  };

  const handlePay = async () => {
    if (!selected) return;
    setPayStep("loading");
    try {
      const paid = await paymentService.pay(selected.id);
      await load();
      setPaidExplorerUrl(paid.explorerUrl ?? null);
      setSelected(paid);
      setPayStep("success");
      toast.success(t("Contribution confirmed on-chain", "Iuran terkonfirmasi on-chain"), {
        action: paid.explorerUrl
          ? {
              label: "Explorer",
              onClick: () => window.open(paid.explorerUrl, "_blank"),
            }
          : undefined,
      });
    } catch (error) {
      setPayStep("confirm");
      toast.error(
        error instanceof Error ? error.message : t("Payment failed.", "Pembayaran gagal.")
      );
    }
  };

  const sorted = [...payments].sort(
    (a, b) => +new Date(b.dueDate) - +new Date(a.dueDate)
  );

  return (
    <PageShell
      title={t("Payments", "Pembayaran")}
      description={t("Pay contributions on-chain, then confirm them with the server.", "Bayar iuran on-chain (deposit_contribution) lalu konfirmasi ke server.")}
    >
      <div className="space-y-6 animate-fade-in">
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <SummaryCard
                icon={CheckCircle2}
                label={t("Total paid", "Total dibayar")}
                value={formatUsdc(summary?.totalPaid ?? 0)}
                tone="success"
              />
              <SummaryCard
                icon={Clock}
                label={t("Outstanding", "Tertunggak")}
                value={formatUsdc(summary?.outstanding ?? 0)}
                tone="warning"
              />
              <SummaryCard
                icon={Calendar}
                label={t("Upcoming", "Mendatang")}
                value={formatUsdc(summary?.upcoming ?? 0)}
                hint={t(`${summary?.upcomingCount ?? 0} bills`, `${summary?.upcomingCount ?? 0} tagihan`)}
                tone="default"
              />
            </div>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>{t("Payment history", "Riwayat pembayaran")}</CardTitle>
                <BadgeInline count={payments.length} />
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead>
                      <tr className="border-b border-border bg-[#F8F8F4] text-left text-xs text-muted">
                        <th className="px-4 py-3 font-semibold">{t("Group", "Grup arisan")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Round", "Periode")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Amount", "Jumlah")}</th>
                        <th className="px-4 py-3 font-semibold">{t("Date", "Tanggal")}</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold" />
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.map((p) => (
                        <tr
                          key={p.id}
                          className="border-b border-border last:border-0 transition hover:bg-mint/20"
                        >
                          <td className="px-4 py-3.5 font-medium">
                            {p.arisanName}
                          </td>
                          <td className="px-4 py-3.5 text-muted">
                            Periode {p.period}
                          </td>
                          <td className="px-4 py-3.5 font-semibold">
                            {formatUsdc(p.amount)}
                          </td>
                          <td className="px-4 py-3.5 text-muted">
                            {p.status === "paid" && p.paidDate
                              ? formatDateShort(p.paidDate)
                              : formatDateShort(p.dueDate)}
                            {p.status !== "paid" && (
                              <span className="block text-[11px]">
                                {t("due", "jatuh tempo")}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={p.status} />
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openDetail(p)}
                            >
                              <Eye className="h-4 w-4" />
                              Detail
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <Dialog
        open={modalOpen}
        onOpenChange={(o) => (o ? setModalOpen(true) : closeModal())}
      >
        <DialogContent className="max-w-md">
          {selected && payStep === "detail" && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-primary" />
                  {t("Payment details", "Detail pembayaran")}
                </DialogTitle>
                <DialogDescription>{selected.arisanName}</DialogDescription>
              </DialogHeader>
              <dl className="space-y-3 text-sm">
                <DetailRow label={t("Round", "Periode")} value={String(selected.period)} />
                <DetailRow
                  label={t("Amount", "Jumlah")}
                  value={formatUsdc(selected.amount)}
                  bold
                />
                <DetailRow
                  label={t("Due date", "Jatuh tempo")}
                  value={formatDateShort(selected.dueDate)}
                />
                {selected.paidDate && (
                  <DetailRow
                    label={t("Paid", "Dibayar")}
                    value={formatDateShort(selected.paidDate)}
                  />
                )}
                {selected.reference && (
                  <DetailRow
                    label={t("Reference", "Referensi")}
                    value={selected.reference}
                    mono
                  />
                )}
                <DetailRow
                  label="Status"
                  value={<StatusBadge status={selected.status} />}
                />
              </dl>
              <DialogFooter className="gap-2 sm:gap-2">
                {(selected.status === "pending" ||
                  selected.status === "overdue") && (
                  <Button
                    className="w-full sm:w-auto"
                    onClick={() => setPayStep("confirm")}
                  >
                    {t("Pay now", "Bayar sekarang")}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </DialogFooter>
            </>
          )}

          {selected && payStep === "confirm" && (
            <>
              <DialogHeader>
                <DialogTitle>{t("Confirm payment", "Konfirmasi pembayaran")}</DialogTitle>
                <DialogDescription>
                  {t("Your wallet will sign the on-chain deposit.", "Dompet akan menandatangani deposit_contribution on-chain.")}
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-xl border border-border bg-[#F8F8F4] p-4 space-y-2 text-sm">
                <p className="font-semibold">{selected.arisanName}</p>
                <p className="text-muted">{t("Round", "Periode")} {selected.period}</p>
                <p className="text-2xl font-bold text-primary">
                  {formatUsdc(selected.amount)}
                </p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPayStep("detail")}>
                  {t("Back", "Kembali")}
                </Button>
                <Button onClick={() => void handlePay()}>
                  {t("Confirm & pay", "Konfirmasi & bayar")}
                </Button>
              </DialogFooter>
            </>
          )}

          {payStep === "loading" && (
            <div className="flex flex-col items-center gap-4 py-10">
              <Loader2 className="h-10 w-10 animate-spin text-primary animate-pulse-soft" />
              <p className="text-sm text-muted">
                {t("Signing & sending the deposit on-chain…", "Menandatangani & mengirim deposit on-chain...")}
              </p>
            </div>
          )}

          {selected && payStep === "success" && (
            <>
              <DialogHeader className="items-center text-center">
                <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f6ef] text-success">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <DialogTitle>{t("Payment successful", "Pembayaran berhasil")}</DialogTitle>
                <DialogDescription>
                  {t("Contribution verified for", "Iuran terverifikasi untuk")} {selected.arisanName}
                </DialogDescription>
              </DialogHeader>
              <p className="text-center text-2xl font-bold">
                {formatUsdc(selected.amount)}
              </p>
              {paidExplorerUrl && (
                <Button asChild variant="outline" className="w-full">
                  <a
                    href={paidExplorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("View on Explorer", "Lihat di Explorer")}
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </Button>
              )}
              <DialogFooter>
                <Button className="w-full" onClick={closeModal}>
                  {t("Close", "Tutup")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint?: string;
  tone: "default" | "success" | "warning";
}) {
  const bg =
    tone === "success"
      ? "bg-[#e8f6ef]"
      : tone === "warning"
        ? "bg-[#fbf3e4]"
        : "bg-mint";
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-sm text-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
        <div className={`rounded-xl p-2.5 text-primary ${bg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </CardContent>
    </Card>
  );
}

function DetailRow({
  label,
  value,
  bold,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  bold?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4 border-b border-border pb-2 last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd
        className={`text-right ${bold ? "font-bold" : "font-medium"} ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

function BadgeInline({ count }: { count: number }) {
  return (
    <span className="text-xs text-muted">{count} entri</span>
  );
}