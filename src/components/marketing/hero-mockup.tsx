"use client";

import { BadgeCheck, Users } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatUsdc } from "@/lib/formatters/usdc";
import { t } from "@/i18n";

export function HeroMockup() {
  return (
    <div className="relative mx-auto w-full max-w-lg">
      <div className="absolute -inset-4 rounded-[2rem] bg-mint/60 blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_24px_60px_-28px_rgba(16,62,48,0.35)]">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white">
              AIS
            </div>
            <div>
              <p className="text-sm font-semibold">Arisan Ibu Semarang</p>
              <p className="text-xs text-muted">{t("Round 5 of 10", "Periode 5 dari 10")}</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#e8f6ef] px-2.5 py-1 text-xs font-semibold text-success">
            <BadgeCheck className="h-3.5 w-3.5" />
            {t("Verified", "Terverifikasi")}
          </span>
        </div>

        <div className="space-y-5 p-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">
              {t("Total collected", "Total terkumpul")}
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">
              {formatUsdc(250_000_000n)}
            </p>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted">{t("Payment progress", "Progress pembayaran")}</span>
              <span className="font-semibold">{t("8/10 members", "8/10 anggota")}</span>
            </div>
            <Progress value={80} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-[#F8F8F4] p-3.5">
              <p className="text-xs text-muted">{t("Contribution / member", "Iuran / anggota")}</p>
              <p className="mt-1 text-sm font-semibold">{formatUsdc(25_000_000n)}</p>
            </div>
            <div className="rounded-xl border border-border bg-[#F8F8F4] p-3.5">
              <p className="text-xs text-muted">{t("Next draw", "Pengundian berikutnya")}</p>
              <p className="mt-1 text-sm font-semibold">{t("Dec 28, 2026", "28 Des 2026")}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border px-3.5 py-3">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm text-muted">{t("10 active members", "10 anggota aktif")}</span>
            <div className="ml-auto flex -space-x-2">
              {["SR", "NP", "DL", "AK"].map((initials) => (
                <span
                  key={initials}
                  className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-mint text-[10px] font-semibold text-primary"
                >
                  {initials}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
