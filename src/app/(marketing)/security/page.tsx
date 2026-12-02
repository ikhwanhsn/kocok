"use client";

import Link from "next/link";
import {
  ArrowRight,
  Database,
  KeyRound,
  LockKeyhole,
  Server,
  Shield,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

function getContent() {
  return {
    pillars: [
      {
        icon: Wallet,
        title: t("On-chain custody", "Dana di vault on-chain"),
        description: t(
          "Contributions and collateral are held by the KOCOK program's vault on Solana — not by an organizer or a KOCOK hot wallet. Payouts follow the program's rules.",
          "Iuran dan jaminan disimpan di vault program KOCOK di Solana — bukan di tangan pengurus atau dompet milik KOCOK. Pembayaran mengikuti aturan program."
        ),
      },
      {
        icon: LockKeyhole,
        title: t("Encryption in transit", "Enkripsi dalam perjalanan"),
        description: t(
          "All traffic between your device and KOCOK is protected with modern TLS. Sensitive data is never sent unencrypted.",
          "Semua komunikasi antara perangkat Anda dan layanan KOCOK dilindungi dengan TLS modern. Data sensitif tidak dikirim tanpa enkripsi."
        ),
      },
      {
        icon: UserCheck,
        title: t("Role-based access", "Akses berbasis peran"),
        description: t(
          "Organizers and members have different permissions. Sensitive actions — like starting a group or closing a round — are limited to the authorized role, both in the API and on-chain.",
          "Pengurus dan anggota memiliki izin berbeda. Tindakan sensitif — seperti memulai grup atau menutup periode — dibatasi pada peran yang berwenang, baik di API maupun on-chain."
        ),
      },
      {
        icon: Database,
        title: t("Audit trail", "Audit trail"),
        description: t(
          "Important changes are logged with timestamps, and every deposit and payout has a Solana transaction anyone can inspect.",
          "Perubahan penting dicatat dengan timestamp, dan setiap setoran serta pembayaran memiliki transaksi Solana yang bisa diperiksa siapa pun."
        ),
      },
      {
        icon: KeyRound,
        title: t("Secure authentication", "Autentikasi aman"),
        description: t(
          "Signed, http-only sessions; wallets are linked by signing a one-time nonce; Google sign-in uses state and PKCE.",
          "Sesi bertanda tangan dan http-only; dompet ditautkan dengan menandatangani nonce sekali pakai; login Google memakai state dan PKCE."
        ),
      },
      {
        icon: Server,
        title: t("Managed infrastructure", "Infrastruktur terkelola"),
        description: t(
          "Hosted on managed platforms with separated environments and secrets that never reach the browser.",
          "Di-hosting pada platform terkelola dengan pemisahan lingkungan dan secret yang tidak pernah sampai ke browser."
        ),
      },
    ],
    practices: [
      t("Least-privilege access for internal services", "Prinsip least-privilege pada layanan internal"),
      t("Input validation on client and server", "Validasi input di sisi klien dan server"),
      t("Rate limiting to prevent API abuse", "Pembatasan rate untuk mencegah penyalahgunaan API"),
      t("Automated tests and CI on every change", "Test otomatis dan CI di setiap perubahan"),
      t("Code and dependency review before release", "Review kode dan dependency sebelum rilis"),
    ],
  };
}

export default function SecurityPage() {
  const { pillars, practices } = getContent();
  return (
    <>
      <section className="border-b border-border bg-mint/30">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {t("Security for shared funds and collective trust", "Keamanan untuk dana dan kepercayaan kolektif")}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted leading-relaxed">
            {t(
              "Arisan is shared money. KOCOK adds technical layers that protect data, access, and decision history — so transparency never means carelessly exposing sensitive information.",
              "Arisan adalah uang bersama. KOCOK membangun lapisan teknis agar data, akses, dan riwayat keputusan dilindungi — sehingga transparansi tidak berarti mengekspos informasi sensitif secara sembarangan."
            )}
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="text-2xl font-bold text-foreground">{t("Security pillars", "Pilar keamanan")}</h2>
          <p className="mt-2 max-w-xl text-muted">
            {t(
              "The framework we use when designing every feature — from the dashboard to the draw.",
              "Kerangka yang kami gunakan saat merancang fitur baru — dari dashboard hingga pengundian."
            )}
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pillars.map((item) => (
              <article
                key={item.title}
                className="rounded-2xl border border-border bg-surface p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold text-foreground">
                {t("Operational practices", "Praktik operasional")}
              </h2>
              <p className="mt-3 text-muted leading-relaxed">
                {t(
                  "Security isn't just a feature — it's a team habit. These are the commitments we apply while building KOCOK.",
                  "Keamanan bukan hanya fitur — ini kebiasaan tim. Berikut komitmen yang kami terapkan dalam pengembangan KOCOK."
                )}
              </p>
            </div>
            <ul className="space-y-3 rounded-2xl border border-border bg-background p-6">
              {practices.map((text) => (
                <li key={text} className="flex items-start gap-3 text-sm">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span className="text-foreground">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="rounded-2xl border border-border bg-mint/30 p-6 sm:p-8">
            <h2 className="text-lg font-semibold text-foreground">
              {t("Release status", "Status rilis")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {t(
                "KOCOK currently runs on Solana Devnet with test USDC — no real money is at stake. The on-chain program is open source and anyone can inspect it. An independent security audit will be completed before the Mainnet launch.",
                "KOCOK saat ini berjalan di Solana Devnet dengan USDC uji coba — tidak ada uang sungguhan yang dipertaruhkan. Program on-chain bersifat open source dan dapat diperiksa siapa pun. Audit keamanan independen akan dilakukan sebelum peluncuran di Mainnet."
              )}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {t(
                "Found a vulnerability? Report it privately via",
                "Jika Anda menemukan celah keamanan, laporkan secara privat melalui"
              )}{" "}
              <a
                href="https://github.com/ikhwanhsn/kocok/security/advisories/new"
                className="font-medium text-primary hover:underline"
                target="_blank"
                rel="noreferrer"
              >
                GitHub Security Advisory
              </a>
              .
            </p>
          </div>
        </div>
      </section>

      <section className="bg-primary">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            {t("Transparency starts with a secure platform", "Transparansi dimulai dari platform yang aman")}
          </h2>
          <p className="mt-3 max-w-md text-white/85">
            {t("Join a digital arisan built on a clear security foundation.", "Gabung arisan digital dengan fondasi keamanan yang jelas.")}
          </p>
          <Button
            size="lg"
            className="mt-8 bg-white text-primary hover:bg-mint"
            asChild
          >
            <Link href="/register">
              {t("Start an arisan", "Mulai Arisan")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}