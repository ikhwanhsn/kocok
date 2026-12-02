"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { useGroupRealtime } from "@/hooks/use-group-realtime";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { StatusBadge } from "@/components/shared/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { formatUsdc } from "@/lib/formatters/usdc";
import { formatDateShort } from "@/lib/formatters/date";
import { PublicKey } from "@solana/web3.js";
import {
  buildSettleRemainingAccounts,
  findMemberPda,
  getClientConnection,
  getKocokProgramId,
  getProgram,
  readOnlyWallet,
  type OnChainArisanGroup,
} from "@/lib/solana";
import { arisanService, blockchainService } from "@/services";
import { useAuthStore } from "@/store/auth-store";
import type { DrawSession } from "@/types/draw";
import type { ArisanGroup } from "@/types/arisan";
import { t } from "@/i18n";

type DrawPhase = "idle" | "preparing" | "shuffling" | "settled" | "paid";

export default function ArisanDrawPage() {
  const params = useParams();
  const arisanId = String(params.id);
  const user = useAuthStore((s) => s.user);

  const [group, setGroup] = useState<ArisanGroup | null>(null);
  const [onChain, setOnChain] = useState<OnChainArisanGroup | null>(null);
  const [session, setSession] = useState<DrawSession | null>(null);
  const [phase, setPhase] = useState<DrawPhase>("preparing");
  const [displayIndex, setDisplayIndex] = useState(0);
  const [winnerModalOpen, setWinnerModalOpen] = useState(false);
  const [lastExplorerUrl, setLastExplorerUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shuffleRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [predictedWinnerLabel, setPredictedWinnerLabel] = useState<
    string | null
  >(null);

  const eligibleCount = session?.eligibleMembers.length ?? 0;
  const myMember = group?.members.find((m) => m.userId === user?.id);
  const isOrganizer = user?.id === group?.organizerId;

  const refreshGroup = useCallback(async () => {
    const g = await arisanService.getById(arisanId);
    if (g) {
      setGroup(g);
      if (g.onChainGroupAddress) {
        const chain = await arisanService.fetchOnChainState(arisanId);
        setOnChain(chain);
        if (chain?.roundStatus === "drawSettled") setPhase("settled");
        if (chain?.roundStatus === "payoutCompleted") setPhase("paid");
      }
    }
  }, [arisanId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const g = await arisanService.getById(arisanId);
      if (cancelled || !g) return;
      setGroup(g);
      if (g.onChainGroupAddress) {
        const chain = await arisanService.fetchOnChainState(arisanId);
        if (!cancelled) {
          setOnChain(chain);
          if (chain?.roundStatus === "drawSettled") setPhase("settled");
          else if (chain?.roundStatus === "payoutCompleted") setPhase("paid");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [arisanId]);

  useGroupRealtime(arisanId, () => {
    void refreshGroup();
  });

  useEffect(() => {
    if (!group) return;
    let cancelled = false;
    void blockchainService
      .prepareDraw(group.id, group.currentPeriod)
      .then((s) => {
        if (!cancelled) {
          setSession(s);
          setPhase((prev) =>
            prev === "settled" || prev === "paid" ? prev : "idle"
          );
        }
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(
            error instanceof Error
              ? error.message
              : t("Couldn't prepare the draw session.", "Gagal menyiapkan sesi undian.")
          );
          setPhase("idle");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [group]);

  useEffect(() => {
    return () => {
      if (shuffleRef.current) clearInterval(shuffleRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      if (
        !group?.onChainGroupAddress ||
        !onChain?.turnOrder?.length ||
        onChain.roundStatus === "drawSettled" ||
        onChain.roundStatus === "payoutCompleted"
      ) {
        if (!cancelled) setPredictedWinnerLabel(null);
        return;
      }

      try {
        const programId = getKocokProgramId();
        const groupPda = new PublicKey(group.onChainGroupAddress);
        const turnOrder = onChain.turnOrder.map((w) => new PublicKey(w));
        const connection = getClientConnection();
        const program = getProgram(connection, readOnlyWallet(), programId);
        const memberPdas = turnOrder.map(
          (wallet) => findMemberPda(groupPda, wallet, programId)[0]
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const fetched = await (program.account as any).member.fetchMultiple(
          memberPdas
        );
        const members = new Map<
          string,
          { status: unknown; hasWon: boolean }
        >();
        for (let i = 0; i < turnOrder.length; i++) {
          const account = fetched[i] as
            | { status: unknown; hasWon: boolean }
            | null;
          if (!account) continue;
          members.set(turnOrder[i].toBase58(), {
            status: account.status,
            hasWon: Boolean(account.hasWon),
          });
        }
        const { predictedWinner } = buildSettleRemainingAccounts(
          groupPda,
          { turnOrder, turnCursor: onChain.turnCursor },
          members,
          programId
        );
        if (cancelled) return;
        const wallet = predictedWinner.toBase58();
        const member = group.members.find((m) => m.walletAddress === wallet);
        setPredictedWinnerLabel(
          member?.name ?? `${wallet.slice(0, 4)}…${wallet.slice(-4)}`
        );
      } catch {
        if (!cancelled) setPredictedWinnerLabel(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [group, onChain]);

  const stopShuffle = useCallback(() => {
    if (shuffleRef.current) {
      clearInterval(shuffleRef.current);
      shuffleRef.current = null;
    }
  }, []);

  const startShuffle = useCallback(
    (members: DrawSession["eligibleMembers"]) => {
      stopShuffle();
      if (!members.length) return;
      shuffleRef.current = setInterval(() => {
        setDisplayIndex((prev) => (prev + 1) % members.length);
      }, 90);
    },
    [stopShuffle]
  );

  const playWinnerVoice = useCallback(
    async (period: number) => {
      try {
        const v = await apiFetch<{ voiceUrl: string | null }>(
          `/api/groups/${arisanId}/voice/winner?roundNumber=${period}`
        );
        if (!v.voiceUrl) return;
        setVoiceUrl(v.voiceUrl);
        const audio = new Audio(v.voiceUrl);
        audioRef.current = audio;
        setVoicePlaying(true);
        void audio.play().catch(() => setVoicePlaying(false));
        audio.onended = () => setVoicePlaying(false);
      } catch {
        /* voice optional */
      }
    },
    [arisanId]
  );

  const handleUndi = async () => {
    if (!session || !group) return;
    setBusy(true);
    setPhase("shuffling");
    startShuffle(session.eligibleMembers);
    try {
      const result = await blockchainService.settleDraw(group.id);
      stopShuffle();
      const winnerIdx = session.eligibleMembers.findIndex(
        (m) => m.id === result.winnerId
      );
      if (winnerIdx >= 0) setDisplayIndex(winnerIdx);
      setSession({
        ...session,
        status: "completed",
        winnerId: result.winnerId,
        verification: {
          provider: "rotation",
          requestId: result.signature,
          txSignature: result.signature,
          explorerUrl: result.explorerUrl,
          status: "verified",
          isDemo: false,
        },
      });
      setLastExplorerUrl(result.explorerUrl);
      setPhase("settled");
      setWinnerModalOpen(true);
      toast.success(t("Draw settled on-chain", "Undian settled on-chain"), {
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
      await refreshGroup();
    } catch (error) {
      stopShuffle();
      setPhase("idle");
      toast.error(
        error instanceof Error ? error.message : t("Draw failed.", "Gagal mengundi.")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCairkan = async () => {
    if (!group) return;
    setBusy(true);
    try {
      const result = await blockchainService.payoutWinner(group.id);
      setLastExplorerUrl(result.explorerUrl);
      setPhase("paid");
      toast.success(t("Winner payout complete", "Payout pemenang selesai"), {
        action: {
          label: "Explorer",
          onClick: () => window.open(result.explorerUrl, "_blank"),
        },
      });
      await playWinnerVoice(group.currentPeriod);
      await refreshGroup();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Payout failed.", "Gagal mencairkan payout.")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleNextRound = async () => {
    if (!group) return;
    setBusy(true);
    try {
      const result = await arisanService.closeRound(group.id);
      setLastExplorerUrl(result.explorerUrl);
      toast.success(
        result.completed ? t("Group completed", "Arisan selesai") : t("Next round opened", "Putaran berikutnya dibuka"),
        {
          action: {
            label: "Explorer",
            onClick: () => window.open(result.explorerUrl, "_blank"),
          },
        }
      );
      setPhase("idle");
      await refreshGroup();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("Couldn't close the round.", "Gagal menutup putaran.")
      );
    } finally {
      setBusy(false);
    }
  };

  if (!group) {
    return (
      <PageShell title={t("Draw", "Pengundian")} description={t("Group not found.", "Grup tidak ditemukan.")}>
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-muted">{t("No group exists with this ID.", "Arisan dengan ID ini tidak ada.")}</p>
            <Button asChild className="mt-4" variant="secondary">
              <Link href="/app">{t("Back to dashboard", "Kembali ke dashboard")}</Link>
            </Button>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  const displayed =
    session?.eligibleMembers[displayIndex] ?? session?.eligibleMembers[0];
  const winner =
    (phase === "settled" || phase === "paid") && session?.winnerId
      ? session.eligibleMembers.find((m) => m.id === session.winnerId)
      : null;

  const paymentProgress =
    group.memberCount > 0
      ? (group.paidMembersThisPeriod / group.memberCount) * 100
      : 0;

  const canUndi =
    !busy &&
    phase === "idle" &&
    Boolean(session) &&
    (!onChain || onChain.roundStatus === "contributionsComplete");

  const canCairkan =
    !busy &&
    (phase === "settled" || onChain?.roundStatus === "drawSettled");

  const canCloseRound =
    isOrganizer &&
    !busy &&
    (phase === "paid" || onChain?.roundStatus === "payoutCompleted");

  return (
    <PageShell
      title={t("Time to pick this round's recipient.", "Saatnya menentukan penerima arisan.")}
      description={t("On-chain rotation draw — settle, pay out, then move to the next round.", "Undian rotasi on-chain — settle, cairkan, lalu lanjut putaran.")}
      actions={
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/app/arisan/${group.id}`}>
              <ArrowLeft className="h-4 w-4" />
              {t("Group details", "Detail grup")}
            </Link>
          </Button>
        </div>
      }
    >
      <div className="space-y-6 animate-fade-in">
        {onChain && (
          <div className="rounded-xl border border-border bg-[#F8F8F4] px-4 py-3 text-sm text-muted">
            On-chain: <span className="font-medium text-foreground">{onChain.status}</span>
            {" · "}
            {t("round", "putaran")} {onChain.currentRound}/{onChain.totalRounds}
            {" · "}
            <span className="font-medium text-foreground">{onChain.roundStatus}</span>
            {lastExplorerUrl && (
              <>
                {" · "}
                <a
                  href={lastExplorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  Explorer <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            icon={Users}
            label={t("Eligible members", "Peserta layak")}
            value={String(eligibleCount)}
            hint={t("Haven't won yet & meet the requirements", "Belum pernah menang & memenuhi syarat")}
          />
          <StatTile
            icon={Wallet}
            label={t("Round pool", "Pool periode")}
            value={formatUsdc(session?.poolAmount ?? group.totalCollected)}
            hint={`${t("Round", "Periode")} ${group.currentPeriod}`}
          />
          <StatTile
            icon={Sparkles}
            label={t("Draw date", "Jadwal undian")}
            value={formatDateShort(group.nextDrawDate)}
            hint={t(`${group.totalPeriods} rounds total`, `${group.totalPeriods} periode total`)}
          />
          <StatTile
            icon={ShieldCheck}
            label={t("Your status", "Status Anda")}
            value={myMember?.eligible ? t("Eligible", "Layak") : t("Not eligible", "Tidak layak")}
            hint={
              myMember?.hasWon
                ? t("Already won", "Sudah pernah menang")
                : myMember?.paymentStatus === "paid"
                  ? t("Contribution paid", "Iuran lunas")
                  : t("Check contribution", "Periksa iuran")
            }
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3 overflow-hidden border-primary/15">
            <CardHeader className="border-b border-border bg-mint/40">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white">
                    {group.avatar}
                  </div>
                  <div>
                    <CardTitle>{group.name}</CardTitle>
                    <p className="text-sm text-muted">
                      {group.organizerName} · {group.memberCount} anggota
                    </p>
                  </div>
                </div>
                <StatusBadge status={group.status} />
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="mb-4 flex justify-between text-xs text-muted">
                <span>{t(`Round ${group.currentPeriod} contribution progress`, `Progres iuran periode ${group.currentPeriod}`)}</span>
                <span>
                  {group.paidMembersThisPeriod}/{group.memberCount}
                </span>
              </div>
              <Progress value={paymentProgress} className="mb-8" />

              <div
                className={`relative mx-auto flex max-w-md flex-col items-center rounded-2xl border-2 px-6 py-10 text-center transition-colors ${
                  phase === "shuffling"
                    ? "border-primary/40 bg-mint/50 animate-draw-shuffle"
                    : phase === "settled" || phase === "paid"
                      ? "border-success/40 bg-[#e8f6ef]"
                      : "border-border bg-[#F8F8F4]"
                }`}
              >
                {phase === "preparing" && (
                  <MotionDivIdle label={t("Preparing eligible members…", "Menyiapkan peserta layak...")} />
                )}
                {phase !== "preparing" && displayed && (
                  <>
                    <Avatar
                      className={`h-24 w-24 border-4 border-white shadow-lg ${
                        phase === "shuffling" ? "animate-pulse-soft" : ""
                      }`}
                    >
                      <AvatarFallback className="text-2xl">
                        {winner ? winner.avatar : displayed.avatar}
                      </AvatarFallback>
                    </Avatar>
                    <p
                      className={`mt-5 text-2xl font-bold tracking-tight ${
                        phase === "shuffling" ? "text-primary" : ""
                      }`}
                    >
                      {winner ? winner.name : displayed.name}
                    </p>
                    <p className="mt-2 text-sm text-muted">
                      {phase === "shuffling"
                        ? t("Drawing on-chain…", "Mengundi on-chain...")
                        : phase === "settled"
                          ? t("Winner settled — ready for payout", "Pemenang settled — siap dicairkan")
                          : phase === "paid"
                            ? t("Payout complete", "Payout selesai")
                            : t("Ready to draw", "Siap untuk diundi")}
                    </p>
                    {phase === "idle" && predictedWinnerLabel && (
                      <p className="mt-3 text-sm font-medium text-foreground">
                        {t("Predicted winner", "Prediksi pemenang")}:{" "}
                        <span className="text-primary">
                          {predictedWinnerLabel}
                        </span>
                      </p>
                    )}
                  </>
                )}
                {phase === "shuffling" && (
                  <Loader2 className="mt-4 h-6 w-6 animate-spin text-primary" />
                )}
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button
                  size="lg"
                  className="min-w-[160px]"
                  disabled={!canUndi}
                  onClick={() => void handleUndi()}
                >
                  {phase === "shuffling" ? (
                    <>
                      <Loader2 className="animate-spin" />
                      {t("Drawing…", "Mengundi...")}
                    </>
                  ) : (
                    <>
                      <Trophy />
                      {t("Draw", "Undi")}
                    </>
                  )}
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  className="min-w-[160px]"
                  disabled={!canCairkan}
                  onClick={() => void handleCairkan()}
                >
                  {busy && phase === "settled" ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Wallet />
                  )}
                  {t("Pay out", "Cairkan")}
                </Button>
                {isOrganizer && (
                  <Button
                    size="lg"
                    variant="outline"
                    className="min-w-[160px]"
                    disabled={!canCloseRound}
                    onClick={() => void handleNextRound()}
                  >
                    {busy && phase === "paid" ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <CheckCircle2 />
                    )}
                    {t("Next round", "Putaran berikutnya")}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">{t("Eligible for the draw", "Daftar layak undian")}</CardTitle>
            </CardHeader>
            <CardContent className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {(session?.eligibleMembers ?? []).map((m) => (
                <MotionListItem
                  key={m.id}
                  member={m}
                  active={
                    phase === "shuffling" &&
                    session?.eligibleMembers[displayIndex]?.id === m.id
                  }
                  winner={
                    Boolean(session?.winnerId === m.id) &&
                    (phase === "settled" || phase === "paid")
                  }
                />
              ))}
            </CardContent>
          </Card>
        </div>

        {session?.verification && (
          <VerificationCard
            verification={session.verification}
            group={group}
            winnerName={winner?.name ?? ""}
          />
        )}
      </div>

      <WinnerDialog
        open={winnerModalOpen}
        onOpenChange={setWinnerModalOpen}
        winner={winner}
        poolAmount={session?.poolAmount ?? group.totalCollected}
        period={group.currentPeriod}
        verification={session?.verification}
        groupName={group.name}
        voiceUrl={voiceUrl}
        voicePlaying={voicePlaying}
      />
    </PageShell>
  );
}

function StatTile({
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
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-lg font-bold">{value}</p>
            <p className="mt-0.5 text-[11px] text-muted">{hint}</p>
          </div>
          <div className="rounded-lg bg-mint p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MotionDivIdle({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-3 animate-pulse-soft">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

function MotionListItem({
  member,
  active,
  winner,
}: {
  member: { id: string; name: string; avatar: string };
  active: boolean;
  winner: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
        winner
          ? "border-success/40 bg-[#e8f6ef]"
          : active
            ? "border-primary/40 bg-mint"
            : "border-border"
      }`}
    >
      <Avatar className="h-9 w-9">
        <AvatarFallback className="text-xs">{member.avatar}</AvatarFallback>
      </Avatar>
      <span className="flex-1 text-sm font-medium">{member.name}</span>
      {winner && <Badge variant="success">{t("Winner", "Menang")}</Badge>}
    </div>
  );
}

function VerificationCard({
  verification,
  group,
  winnerName,
}: {
  verification: NonNullable<DrawSession["verification"]>;
  group: ArisanGroup;
  winnerName: string;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{t("Draw verification", "Verifikasi pengundian")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-border bg-[#F8F8F4] p-4 text-sm">
          <Row label={t("Provider", "Penyedia")} value={verification.provider} />
          <Row label="Request ID" value={verification.requestId} mono />
          <Row
            label={t("Transaction", "Transaksi")}
            value={`${verification.txSignature.slice(0, 18)}…`}
            mono
          />
          <Row label={t("Recipient", "Penerima")} value={winnerName} />
          <Row label={t("Group", "Grup")} value={group.name} />
          <Row
            label="Status"
            value={
              <Badge variant="success">
                {verification.status.toUpperCase()}
              </Badge>
            }
          />
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-mint/30 p-4">
          <p className="text-sm leading-relaxed text-muted">
            {t(
              "The result is verified from the on-chain DrawSettled event (turn-order rotation).",
              "Hasil undian diverifikasi dari event DrawSettled on-chain (rotasi turn_order)."
            )}
          </p>
          <Button asChild variant="outline" className="w-full">
            <a
              href={verification.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("Open in Explorer", "Buka di Explorer")}
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Row({
  label,
  value,
  mono,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
      <span className="text-muted">{label}</span>
      <span className={mono ? "font-mono text-xs break-all" : "font-medium"}>
        {value}
      </span>
    </div>
  );
}

function WinnerDialog({
  open,
  onOpenChange,
  winner,
  poolAmount,
  period,
  verification,
  groupName,
  voiceUrl,
  voicePlaying,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  winner: { name: string; avatar: string } | null | undefined;
  poolAmount: string | number;
  period: number;
  verification: DrawSession["verification"];
  groupName: string;
  voiceUrl?: string | null;
  voicePlaying?: boolean;
}) {
  if (!winner) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-success/20">
        <DialogHeader className="items-center text-center">
          <div
            className={`mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#e8f6ef] text-success animate-winner-reveal ${
              voicePlaying ? "animate-voice-ring" : ""
            }`}
          >
            <Trophy className="h-7 w-7" />
          </div>
          <DialogTitle className="text-xl animate-winner-reveal">
            {t("Congratulations", "Selamat")}, {winner.name}!
          </DialogTitle>
          <DialogDescription>
            {t(`${groupName} payout recipient · round ${period}`, `Penerima arisan ${groupName} · periode ${period}`)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <Avatar className="h-20 w-20 border-4 border-mint shadow-md animate-winner-reveal">
            <AvatarFallback className="text-xl">{winner.avatar}</AvatarFallback>
          </Avatar>
          {voiceUrl && (
            <p className="text-xs text-muted">
              {voicePlaying
                ? t("Playing voice announcement…", "Memutar pengumuman suara…")
                : t("Voice announcement ready to play.", "Pengumuman suara siap diputar.")}
            </p>
          )}
          <p className="text-3xl font-bold text-primary">
            {formatUsdc(poolAmount)}
          </p>
          <p className="text-sm text-muted">
            Diumumkan {formatDateShort(new Date().toISOString())}
          </p>
          {verification && (
            <div className="w-full rounded-xl border border-border bg-mint/30 p-3 text-left text-xs">
              <p className="font-semibold text-foreground">On-chain settle</p>
              <p className="mt-1 font-mono text-muted break-all">
                {verification.txSignature}
              </p>
              <Button asChild variant="link" className="mt-1 h-auto p-0 text-xs">
                <a
                  href={verification.explorerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("View on Explorer", "Lihat di Explorer")}
                </a>
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
