"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useGroupRealtime } from "@/hooks/use-group-realtime";
import { CekBandarBadge } from "@/components/arisan/cek-bandar-badge";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  CircleDollarSign,
  Copy,
  Loader2,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { arisanService } from "@/services";
import { useAuthStore } from "@/store/auth-store";
import type { OnChainArisanGroup } from "@/lib/solana";
import {
  formatApproxIdr,
  formatUsdc,
  mulUsdcBase,
} from "@/lib/formatters/usdc";
import { formatDateShort, formatRelative } from "@/lib/formatters/date";
import type { ArisanGroup, ArisanMember, Contribution } from "@/types/arisan";
import { t } from "@/i18n";
import { categoryLabel } from "@/lib/labels";

const getFrequencyUnit = (): Record<ArisanGroup["frequency"], string> => ({
  mingguan: t("week", "minggu"),
  "dua-mingguan": t("2 weeks", "2 minggu"),
  bulanan: t("month", "bulan"),
});

const getPaymentLabel = (): Record<string, string> => ({
  paid: t("Paid", "Lunas"),
  pending: t("Pending", "Menunggu"),
  overdue: t("Overdue", "Terlambat"),
  exempt: t("Exempt", "Dikecualikan"),
});

export default function ArisanDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;
  const user = useAuthStore((s) => s.user);

  const [arisan, setArisan] = useState<ArisanGroup | null>(null);
  const [onChain, setOnChain] = useState<OnChainArisanGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [starting, setStarting] = useState(false);

  const loadGroup = useCallback(async (showSpinner = true) => {
    if (!id) return;
    if (showSpinner) setLoading(true);
    setNotFound(false);
    try {
      const data = await arisanService.getById(id);
      if (!data) {
        setNotFound(true);
        setArisan(null);
        setOnChain(null);
      } else {
        setArisan(data);
        if (data.onChainGroupAddress) {
          const chain = await arisanService.fetchOnChainState(id);
          setOnChain(chain);
        } else {
          setOnChain(null);
        }
      }
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let ignore = false;
    void (async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const data = await arisanService.getById(id);
        if (ignore) return;
        if (!data) {
          setNotFound(true);
          setArisan(null);
          setOnChain(null);
        } else {
          setArisan(data);
          if (data.onChainGroupAddress) {
            const chain = await arisanService.fetchOnChainState(id);
            if (!ignore) setOnChain(chain);
          } else {
            setOnChain(null);
          }
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [id]);

  useGroupRealtime(id, () => {
    void loadGroup(false);
  });

  const paymentProgress = useMemo(() => {
    if (!arisan || arisan.memberCount === 0) return 0;
    return (arisan.paidMembersThisPeriod / arisan.memberCount) * 100;
  }, [arisan]);

  const periodProgress = useMemo(() => {
    if (!arisan || arisan.totalPeriods === 0) return 0;
    return (arisan.currentPeriod / arisan.totalPeriods) * 100;
  }, [arisan]);

  async function handleShare() {
    if (!arisan) return;
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/app/arisan/${arisan.id}`
        : `/app/arisan/${arisan.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("Link copied", "Tautan disalin"), {
        description: t("Share it with your group members.", "Bagikan ke anggota arisanmu."),
      });
    } catch {
      toast.message(t("Copy link", "Salin tautan"), { description: url });
    }
  }

  async function handleStartGroup() {
    if (!arisan) return;
    setStarting(true);
    try {
      const result = await arisanService.startGroup(arisan.id);
      toast.success(t("Group started on-chain", "Arisan dimulai on-chain"), {
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
      await loadGroup(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Couldn't start the group.", "Gagal memulai arisan.")
      );
    } finally {
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <PageShell title={t("Loading…", "Memuat...")} description={t("Fetching group details.", "Mengambil detail arisan.")}>
        <div className="flex flex-col items-center justify-center gap-3 py-24">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted">{t("Loading group details…", "Memuat detail arisan...")}</p>
        </div>
      </PageShell>
    );
  }

  if (notFound || !arisan) {
    return (
      <PageShell
        title={t("Group not found", "Arisan tidak ditemukan")}
        description={t("This group doesn't exist or has been removed.", "Grup ini tidak ada atau sudah dihapus.")}
        actions={
          <Button variant="outline" onClick={() => router.push("/app/arisan")}>
            <ArrowLeft />
            {t("Back", "Kembali")}
          </Button>
        }
      >
        <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-dashed border-border bg-[#F8F8F4] px-6 py-16 text-center">
          <p className="text-sm text-muted">
            {t("Check the link or pick another group from your list.", "Periksa kembali tautan atau pilih arisan lain dari daftar kamu.")}
          </p>
          <Button asChild className="mt-6">
            <Link href="/app/arisan">{t("View my groups", "Lihat Arisan Saya")}</Link>
          </Button>
        </div>
      </PageShell>
    );
  }

  const poolPerDraw = mulUsdcBase(
    arisan.contributionAmount,
    arisan.memberCount
  ).toString();
  const recentActivity = arisan.activities.slice(0, 5);
  const isOrganizer = user?.id === arisan.organizerId;
  const isFull = arisan.memberCount >= arisan.maxMembers;
  const chainOpen = !onChain || onChain.status === "open";
  const canStart =
    isOrganizer &&
    arisan.status === "pending" &&
    isFull &&
    Boolean(arisan.onChainGroupAddress) &&
    chainOpen;
  const canDraw =
    arisan.status === "active" &&
    (!onChain || onChain.status === "active");

  return (
    <PageShell
      title={arisan.name}
      description={arisan.description}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/app/arisan">
              <ArrowLeft />
              {t("Back", "Kembali")}
            </Link>
          </Button>
          <Button variant="secondary" type="button" onClick={handleShare}>
            <Share2 />
            {t("Share", "Bagikan")}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 animate-fade-in">
        <Card className="overflow-hidden border-primary/15">
          <CardContent className="p-0">
            <div className="bg-gradient-to-br from-mint/80 via-surface to-[#F8F8F4] p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint text-sm font-bold text-primary shadow-sm">
                    {arisan.avatar}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                        {arisan.name}
                      </h1>
                      <StatusBadge status={arisan.status} />
                      <Badge variant="outline">{categoryLabel(arisan.category)}</Badge>
                      {onChain && (
                        <Badge variant="outline">
                          On-chain: {onChain.status}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {arisan.memberCount}/{arisan.maxMembers} {t("members", "anggota")}
                      </span>
                      <span>·</span>
                      <span>
                        {t("Organizer", "Penyelenggara")}:{" "}
                        <span className="font-medium text-foreground">
                          {arisan.organizerName}
                        </span>
                        {arisan.organizerVerified && (
                          <BadgeCheck className="ml-1 inline h-4 w-4 text-primary" />
                        )}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-muted">{arisan.location}</p>
                    <div className="mt-3">
                      <CekBandarBadge
                        query={`${arisan.organizerName} ${arisan.name}`}
                      />
                    </div>
                  </div>
                </div>
                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                  {canStart && (
                    <Button
                      size="lg"
                      className="w-full sm:w-auto"
                      disabled={starting}
                      onClick={() => void handleStartGroup()}
                    >
                      {starting ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Sparkles />
                      )}
                      {t("Start group", "Mulai arisan")}
                    </Button>
                  )}
                  {canDraw && (
                    <Button asChild size="lg" className="w-full sm:w-auto">
                      <Link href={`/app/arisan/${arisan.id}/draw`}>
                        <Sparkles />
                        {t("Start draw", "Mulai Pengundian")}
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={CircleDollarSign}
            label={t("Total collected", "Total terkumpul")}
            value={arisan.display?.totalCollected ?? formatUsdc(arisan.totalCollected)}
            hint={`${t("Pool per draw", "Pool per undian")} ~${arisan.display?.poolPerDraw ?? formatUsdc(poolPerDraw)} (${formatApproxIdr(poolPerDraw)})`}
          />
          <StatCard
            icon={Users}
            label={t("Contribution per member", "Iuran per anggota")}
            value={arisan.display?.contributionAmount ?? formatUsdc(arisan.contributionAmount)}
            hint={`${formatApproxIdr(arisan.contributionAmount)} · ${t("per", "per")} ${getFrequencyUnit()[arisan.frequency]}`}
          />
          <StatCard
            icon={CalendarClock}
            label={t("Current round", "Periode berjalan")}
            value={`${arisan.currentPeriod} / ${arisan.totalPeriods}`}
            hint={`${t("Next draw", "Undian berikutnya")} ${formatDateShort(arisan.nextDrawDate)}`}
          />
          <StatCard
            icon={ShieldCheck}
            label={t("Round payments", "Pembayaran periode")}
            value={`${arisan.paidMembersThisPeriod}/${arisan.memberCount}`}
            hint={t("Members paid this round", "Anggota lunas periode ini")}
          />
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
            <TabsTrigger value="overview">{t("Overview", "Ringkasan")}</TabsTrigger>
            <TabsTrigger value="members">
              {t("Members", "Anggota")} ({arisan.members.length})
            </TabsTrigger>
            <TabsTrigger value="contributions">
              {t("Contributions", "Kontribusi")} ({arisan.contributions.length})
            </TabsTrigger>
            <TabsTrigger value="draws">
              {t("Draw history", "Riwayat undian")} ({arisan.drawHistory.length})
            </TabsTrigger>
            <TabsTrigger value="activity">{t("Activity", "Aktivitas")}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>{t("Group progress", "Progres arisan")}</CardTitle>
                  <CardDescription>
                    Periode {arisan.currentPeriod} dari {arisan.totalPeriods}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-2xl font-bold tabular-nums">
                    {Math.round(periodProgress)}%
                  </p>
                  <Progress value={periodProgress} />
                  <p className="text-sm text-muted">
                    {t("Draw method", "Metode undian")}:{" "}
                    {arisan.drawMethod === "random" ? t("Random", "Acak") : t("Sequential", "Berurutan")}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("Upcoming draw", "Undian mendatang")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tracking-tight">
                    {formatDateShort(arisan.nextDrawDate)}
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    {t("Estimated pool", "Nilai pool estimasi")}: {formatUsdc(poolPerDraw)}
                  </p>
                  {canDraw && (
                    <Button asChild variant="secondary" className="mt-4 w-full">
                      <Link href={`/app/arisan/${arisan.id}/draw`}>
                        {t("Prepare draw", "Siapkan pengundian")}
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>{t("This round's payment status", "Status pembayaran periode ini")}</CardTitle>
                <CardDescription>
                  {t(
                    `${arisan.paidMembersThisPeriod} of ${arisan.memberCount} members have paid`,
                    `${arisan.paidMembersThisPeriod} dari ${arisan.memberCount} anggota sudah lunas`
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Progress value={paymentProgress} className="mb-3" />
                <div className="flex flex-wrap gap-2">
                  {arisan.members.map((m) => (
                    <Badge
                      key={m.id}
                      variant={
                        m.paymentStatus === "paid"
                          ? "success"
                          : m.paymentStatus === "overdue"
                            ? "danger"
                            : m.paymentStatus === "pending"
                              ? "warning"
                              : "outline"
                      }
                    >
                      {m.avatar}: {getPaymentLabel()[m.paymentStatus] ?? m.paymentStatus}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("Group rules", "Aturan grup")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-inside list-disc space-y-1.5 text-sm text-muted">
                  {arisan.rules.map((rule, i) => (
                    <li key={i}>{rule}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("Recent activity", "Aktivitas terbaru")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ActivityList items={recentActivity} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="members">
            <Card>
              <CardContent className="p-0">
                <div className="divide-y divide-border">
                  {arisan.members.map((member) => (
                    <MemberRow key={member.id} member={member} />
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contributions">
            <Card>
              <CardContent className="p-0">
                {arisan.contributions.length === 0 ? (
                  <p className="p-6 text-sm text-muted">
                    {t("No contributions recorded yet.", "Belum ada kontribusi tercatat.")}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-[#F8F8F4] text-xs text-muted">
                          <th className="px-4 py-3 font-semibold">{t("Date", "Tanggal")}</th>
                          <th className="px-4 py-3 font-semibold">{t("Member", "Anggota")}</th>
                          <th className="px-4 py-3 font-semibold">{t("Round", "Periode")}</th>
                          <th className="px-4 py-3 font-semibold">{t("Amount", "Nominal")}</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">{t("Reference", "Referensi")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {arisan.contributions.map((c) => (
                          <ContributionRow key={c.id} contribution={c} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="draws">
            <Card>
              <CardContent className="space-y-4 p-4 sm:p-6">
                {arisan.drawHistory.length === 0 ? (
                  <p className="text-sm text-muted">
                    {t("No draws yet.", "Belum ada riwayat pengundian.")}
                  </p>
                ) : (
                  arisan.drawHistory.map((draw) => (
                    <div
                      key={draw.id}
                      className="rounded-xl border border-border p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-11 w-11">
                            <AvatarFallback>{draw.winnerAvatar}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="flex items-center gap-2 font-semibold">
                              <Trophy className="h-4 w-4 text-primary" />
                              {draw.winnerName}
                            </p>
                            <p className="text-xs text-muted">
                              Periode {draw.period} ·{" "}
                              {formatDateShort(draw.date)} ·{" "}
                              {formatUsdc(draw.amount)}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {draw.verified ? (
                            <Badge variant="success">{t("Verified", "Terverifikasi")}</Badge>
                          ) : (
                            <Badge variant="warning">{t("Awaiting verification", "Menunggu verifikasi")}</Badge>
                          )}
                        </div>
                      </div>
                      <TxCopyButton
                        label="TX"
                        value={draw.txSignature}
                        className="mt-3"
                      />
                      <p className="mt-2 text-xs text-muted">
                        Request ID: {draw.requestId}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="activity">
            <Card>
              <CardContent className="p-4 sm:p-6">
                <ActivityList items={arisan.activities} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </PageShell>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-xl font-bold tracking-tight">{value}</p>
            <p className="mt-1 text-xs text-muted">{hint}</p>
          </div>
          <div className="rounded-xl bg-mint p-2 text-primary">
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MemberRow({ member }: { member: ArisanMember }) {
  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Avatar>
          <AvatarFallback>{member.avatar}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold">{member.name}</p>
          <p className="text-xs text-muted capitalize">
            {member.role === "organizer" ? t("Organizer", "Penyelenggara") : t("Member", "Anggota")}
            {member.hasWon && member.wonPeriod != null
              ? ` · ${t("Won round", "Menang periode")} ${member.wonPeriod}`
              : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={member.paymentStatus} />
        <Badge variant={member.eligible ? "success" : "outline"}>
          {member.eligible ? t("Eligible", "Layak undian") : t("Not eligible", "Belum layak")}
        </Badge>
        <span className="text-xs text-muted">
          {member.contributionsPaid}/{member.totalDue} {t("paid", "iuran")}
        </span>
      </div>
    </div>
  );
}

function ContributionRow({ contribution }: { contribution: Contribution }) {
  return (
    <tr>
      <td className="px-4 py-3 whitespace-nowrap">
        {formatDateShort(contribution.date)}
      </td>
      <td className="px-4 py-3 font-medium">{contribution.memberName}</td>
      <td className="px-4 py-3 tabular-nums">{contribution.period}</td>
      <td className="px-4 py-3 font-semibold tabular-nums">
        {formatUsdc(contribution.amount)}
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={contribution.status} />
      </td>
      <td className="px-4 py-3">
        <button
          type="button"
          className="inline-flex max-w-[140px] items-center gap-1 truncate text-xs font-medium text-primary hover:underline"
          onClick={() => {
            void navigator.clipboard.writeText(contribution.reference);
            toast.message(t("Reference copied", "Referensi disalin"));
          }}
        >
          <Copy className="h-3 w-3 shrink-0" />
          {contribution.reference}
        </button>
      </td>
    </tr>
  );
}

function ActivityList({
  items,
}: {
  items: ArisanGroup["activities"];
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted">{t("No activity yet.", "Belum ada aktivitas.")}</p>;
  }
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-col gap-1 border-b border-border pb-4 last:border-0 last:pb-0 sm:flex-row sm:justify-between"
        >
          <div>
            <p className="text-sm font-semibold">{item.title}</p>
            <p className="text-sm text-muted">{item.description}</p>
            {item.actorName && (
              <p className="mt-0.5 text-xs text-muted">{t("By", "Oleh")} {item.actorName}</p>
            )}
          </div>
          <time className="text-xs text-muted whitespace-nowrap">
            {formatRelative(item.date)}
          </time>
        </li>
      ))}
    </ul>
  );
}

function TxCopyButton({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  const short =
    value.length > 20
      ? `${value.slice(0, 10)}…${value.slice(-8)}`
      : value;
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-left text-xs font-mono hover:bg-mint/40 ${className ?? ""}`}
      onClick={() => {
        void navigator.clipboard.writeText(value);
        toast.success(t(`${label} copied`, `${label} disalin`));
      }}
    >
      <Copy className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span>
        {label}: {short}
      </span>
    </button>
  );
}