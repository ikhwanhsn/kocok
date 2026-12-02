"use client";

import Link from "next/link";
import { Logo } from "@/components/shared/logo";
import { t } from "@/i18n";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            {t(
              "Transparent digital arisan. Every contribution is recorded and every draw is verifiable — no blind trust required.",
              "Arisan digital yang lebih transparan. Kontribusi tercatat, pengundian dapat diverifikasi — tanpa perlu sekadar percaya."
            )}
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold">{t("Product", "Produk")}</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <Link href="/how-it-works" className="hover:text-foreground">
                {t("How it works", "Cara Kerja")}
              </Link>
            </li>
            <li>
              <Link href="/security" className="hover:text-foreground">
                {t("Security", "Keamanan")}
              </Link>
            </li>
            <li>
              <Link href="/register" className="hover:text-foreground">
                {t("Start an arisan", "Mulai Arisan")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold">{t("Project", "Proyek")}</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li>
              <a
                href="https://github.com/ikhwanhsn/kocok"
                className="hover:text-foreground"
                target="_blank"
                rel="noreferrer"
              >
                GitHub (open source)
              </a>
            </li>
            <li>
              <a
                href="https://explorer.solana.com/address/F8eSDVcr233fHdzkENbfoBpoWPXyeMGvNJd7n86DNY7c?cluster=devnet"
                className="hover:text-foreground"
                target="_blank"
                rel="noreferrer"
              >
                {t("Program on Solana Explorer", "Program di Solana Explorer")}
              </a>
            </li>
            <li>
              <a
                href="https://github.com/ikhwanhsn/kocok/issues"
                className="hover:text-foreground"
                target="_blank"
                rel="noreferrer"
              >
                {t("Report an issue", "Laporkan masalah")}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>{t("© 2026 KOCOK. All rights reserved.", "© 2026 KOCOK. Semua hak dilindungi.")}</p>
          <p>{t("Running on Solana Devnet · test USDC, no real money.", "Berjalan di Solana Devnet · USDC uji coba, tanpa uang sungguhan.")}</p>
        </div>
      </div>
    </footer>
  );
}
