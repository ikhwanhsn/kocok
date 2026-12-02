"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, TrendingUp } from "lucide-react";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { apiFetch } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { t } from "@/i18n";

type ScorePayload = {
  overall: number;
  punctuality: number;
  consistency: number;
  completion: number;
  historyLength: number;
  completedContributions: number;
  missedContributions: number;
  disclaimer: string;
};

type HistoryPoint = { month: string; score: number };

const getBreakdownLabels = () => ({
  punctuality: t("Punctuality", "Ketepatan waktu"),
  consistency: t("Consistency", "Konsistensi"),
  completion: t("Completion", "Penyelesaian"),
  historyLength: t("History length", "Lama riwayat"),
});

export default function ScorePage() {
  const user = useAuthStore((s) => s.user);
  const [score, setScore] = useState<ScorePayload | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [s, h] = await Promise.all([
          apiFetch<ScorePayload>("/api/score"),
          apiFetch<HistoryPoint[]>("/api/score/history"),
        ]);
        if (!cancelled) {
          setScore(s);
          setHistory(h);
        }
      } catch {
        if (!cancelled) setScore(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const breakdown = score
    ? {
        punctuality: score.punctuality,
        consistency: score.consistency,
        completion: score.completion,
        historyLength: score.historyLength,
      }
    : null;

  return (
    <PageShell
      title={t("A contribution history that reflects consistency.", "Riwayat kontribusi yang mencerminkan konsistensi.")}
      description={t("KOCOK's internal indicator based on your contribution behavior.", "Indikator internal KOCOK berdasarkan perilaku iuran Anda.")}
    >
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-[#fbf3e4] px-4 py-3 text-sm text-[#9a6b1a]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {t(
              "Skor Arisan is not an official credit rating and does not guarantee creditworthiness.",
              "Skor Arisan bukan rating kredit resmi dan tidak menjamin kelayakan kredit."
            )}
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-muted">{t("Loading score…", "Memuat skor...")}</p>
        ) : !score ? (
          <p className="text-sm text-muted">{t("No score data yet.", "Belum ada data skor.")}</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-2 overflow-hidden border-primary/15">
              <CardContent className="relative p-8 text-center">
                <p className="text-sm font-medium text-muted">Skor Arisan</p>
                <div className="mt-4 flex items-baseline justify-center gap-1">
                  <span className="text-6xl font-bold tracking-tight text-primary">
                    {score.overall}
                  </span>
                  <span className="text-2xl font-semibold text-muted">/100</span>
                </div>
                <p className="mt-3 text-sm text-muted">{user?.name}</p>
                <div className="mx-auto mt-6 max-w-xs">
                  <Progress value={score.overall} className="h-2" />
                </div>
                <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-success">
                  <TrendingUp className="h-3.5 w-3.5" />
                  {t(
                    `${score.completedContributions} verified contributions · ${score.missedContributions} missed`,
                    `${score.completedContributions} kontribusi terverifikasi · ${score.missedContributions} terlewat`
                  )}
                </p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>{t("Score breakdown", "Komponen skor")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {breakdown &&
                  Object.entries(breakdown).map(([key, value]) => (
                    <div key={key}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="text-muted">{getBreakdownLabels()[key as keyof ReturnType<typeof getBreakdownLabels>] ?? key}</span>
                        <span className="font-semibold">{value}</span>
                      </div>
                      <Progress value={value} className="h-2" />
                    </div>
                  ))}
              </CardContent>
            </Card>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("Score history", "Riwayat skor")}</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {history.length === 0 ? (
              <p className="text-sm text-muted">{t("No score history yet.", "Belum ada riwayat skor.")}</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" />
                  <XAxis dataKey="month" tick={{ fill: "#77847C", fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#77847C", fontSize: 12 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name={t("Score", "Skor")}
                    stroke="#145C43"
                    fill="#e6f3ec"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
