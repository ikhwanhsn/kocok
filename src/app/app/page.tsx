"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CircleDollarSign,
  Layers,
  Trophy,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageShell } from "@/components/dashboard/page-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatUsdc, sumUsdcBase } from "@/lib/formatters/usdc";
import { formatDateShort, formatRelative, getGreeting } from "@/lib/formatters/date";
import { useAuthStore } from "@/store/auth-store";
import { arisanService, paymentService } from "@/services";
import type { ArisanGroup } from "@/types/arisan";
import type { Payment } from "@/types/payment";
import { t } from "@/i18n";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [groups, setGroups] = useState<ArisanGroup[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [g, p] = await Promise.all([
          arisanService.listMyArisan(),
          paymentService.list(),
        ]);
        if (!cancelled) {
          setGroups(g);
          setPayments(p);
        }
      } catch {
        if (!cancelled) {
          setGroups([]);
          setPayments([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  const firstName = user.name.split(" ")[0];
  const active = groups.filter((g) => g.status === "active");
  const completed = groups.filter((g) => g.status === "completed");
  const upcomingPayments = payments.filter((p) => p.status === "pending");
  const totalContribution = sumUsdcBase(
    payments.filter((p) => p.status === "paid").map((p) => p.amount)
  );
  const activities = groups
    .flatMap((g) => g.activities.map((a) => ({ ...a, groupName: g.name })))
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .slice(0, 5);
  const nextDraw = active
    .slice()
    .sort((a, b) => +new Date(a.nextDrawDate) - +new Date(b.nextDrawDate))[0];

  const chartData = payments
    .filter((p) => p.status === "paid" && p.paidDate)
    .reduce<{ month: string; kontribusi: number }[]>((acc, p) => {
      const month = (p.paidDate ?? "").slice(0, 7);
      const units = Number(sumUsdcBase([p.amount]));
      const existing = acc.find((x) => x.month === month);
      if (existing) existing.kontribusi += units;
      else acc.push({ month, kontribusi: units });
      return acc;
    }, []);

  return (
    <PageShell
      title={`${getGreeting()}, ${firstName}!`}
      description={t("Here's a summary of your arisan activity.", "Berikut ringkasan aktivitas arisanmu.")}
      actions={
        <Button asChild>
          <Link href="/app/arisan/create">{t("Create group", "Buat Arisan")}</Link>
        </Button>
      }
    >
      <div className="space-y-6 animate-fade-in">
        {loading ? (
          <p className="text-sm text-muted">{t("Loading…", "Memuat data...")}</p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label={t("Active groups", "Arisan aktif")}
            value={String(active.length)}
            icon={Layers}
            hint={t("In progress", "Sedang berjalan")}
          />
          <SummaryCard
            label={t("Total contributions", "Total kontribusi")}
            value={formatUsdc(totalContribution)}
            icon={CircleDollarSign}
            hint={t("Already paid", "Yang sudah dibayar")}
          />
          <SummaryCard
            label={t("Upcoming payments", "Pembayaran mendatang")}
            value={String(upcomingPayments.length)}
            icon={CalendarClock}
            hint={formatUsdc(
              sumUsdcBase(upcomingPayments.map((p) => p.amount))
            )}
          />
          <SummaryCard
            label={t("Completed", "Riwayat selesai")}
            value={String(completed.length)}
            icon={Trophy}
            hint={t("Groups completed", "Grup terselesaikan")}
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="xl:col-span-3">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>{t("Active groups", "Arisan aktif")}</CardTitle>
              <Link
                href="/app/arisan"
                className="text-sm font-medium text-primary hover:underline"
              >
                {t("View all", "Lihat semua")}
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {active.length === 0 ? (
                <p className="text-sm text-muted">
                  {t("No active groups yet.", "Belum ada arisan aktif.")}{" "}
                  <Link href="/app/arisan/create" className="text-primary underline">
                    {t("Create one", "Buat arisan")}
                  </Link>
                </p>
              ) : (
                active.map((group) => {
                  const progress =
                    group.memberCount === 0
                      ? 0
                      : (group.paidMembersThisPeriod / group.memberCount) * 100;
                  return (
                    <Link
                      key={group.id}
                      href={`/app/arisan/${group.id}`}
                      className="block rounded-xl border border-border p-4 transition hover:border-primary/30 hover:bg-mint/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-mint text-xs font-bold text-primary">
                            {group.avatar}
                          </div>
                          <div>
                            <p className="font-semibold">{group.name}</p>
                            <p className="text-xs text-muted">
                              {group.memberCount} anggota ·{" "}
                              {formatUsdc(group.contributionAmount)}/
                              {group.frequency}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={group.status} />
                      </div>
                      <div className="mt-3">
                        <div className="mb-1.5 flex justify-between text-xs text-muted">
                          <span>{t(`Round ${group.currentPeriod} payments`, `Pembayaran periode ${group.currentPeriod}`)}</span>
                          <span>
                            {group.paidMembersThisPeriod}/{group.memberCount}
                          </span>
                        </div>
                        <Progress value={progress} />
                      </div>
                    </Link>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>{t("Next draw", "Pengundian berikutnya")}</CardTitle>
            </CardHeader>
            <CardContent>
              {nextDraw ? (
                <div className="rounded-xl border border-border bg-[#F8F8F4] p-4">
                  <p className="text-sm font-semibold">{nextDraw.name}</p>
                  <p className="mt-3 text-3xl font-bold tracking-tight">
                    {formatDateShort(nextDraw.nextDrawDate)}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {t("Pool", "Dana")}: {formatUsdc(nextDraw.totalCollected)}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {t(
                      `Round ${nextDraw.currentPeriod} of ${nextDraw.totalPeriods}`,
                      `Periode ${nextDraw.currentPeriod} dari ${nextDraw.totalPeriods}`
                    )}
                  </p>
                  <Button asChild className="mt-4 w-full" variant="secondary">
                    <Link href={`/app/arisan/${nextDraw.id}/draw`}>
                      {t("Prepare draw", "Siapkan pengundian")}
                      <ArrowRight />
                    </Link>
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted">{t("No draws scheduled.", "Tidak ada undian terjadwal.")}</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>{t("Contribution trend", "Kinerja kontribusi")}</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              {chartData.length === 0 ? (
                <p className="text-sm text-muted">{t("No contribution data yet.", "Belum ada data kontribusi.")}</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="kontribusi" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#145C43" stopOpacity={0.25} />
                        <stop offset="100%" stopColor="#145C43" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: "#77847C", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => `${Number(v) / 1_000_000}`}
                      tick={{ fill: "#77847C", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={(value) => formatUsdc(Number(value))}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #E8ECE8",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="kontribusi"
                      name={t("Contributions", "Kontribusi")}
                      stroke="#145C43"
                      fill="url(#kontribusi)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>{t("Upcoming payments", "Pembayaran mendatang")}</CardTitle>
              <Link
                href="/app/payments"
                className="text-sm font-medium text-primary hover:underline"
              >
                {t("All", "Semua")}
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {upcomingPayments.length === 0 ? (
                <p className="text-sm text-muted">{t("No pending payments.", "Tidak ada pembayaran tertunda.")}</p>
              ) : (
                upcomingPayments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-border px-3.5 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{p.arisanName}</p>
                      <p className="text-xs text-muted">
                        {t(`Round ${p.period} · due`, `Periode ${p.period} · jatuh tempo`)}{" "}
                        {formatDateShort(p.dueDate)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold">
                      {formatUsdc(p.amount)}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("Recent activity", "Aktivitas terbaru")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activities.length === 0 ? (
              <p className="text-sm text-muted">{t("No activity yet.", "Belum ada aktivitas.")}</p>
            ) : (
              activities.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-1 border-b border-border pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold">{a.title}</p>
                    <p className="text-sm text-muted">
                      {a.description} · {a.groupName}
                    </p>
                  </div>
                  <p className="text-xs text-muted whitespace-nowrap">
                    {formatRelative(a.date)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
            <p className="mt-1 text-xs text-muted">{hint}</p>
          </div>
          <div className="rounded-xl bg-mint p-2.5 text-primary">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
