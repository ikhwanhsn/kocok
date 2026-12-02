"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Eye,
  Handshake,
  LineChart,
  Shuffle,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

function getContent() {
  return {
    phases: [
      {
        icon: ClipboardList,
        title: t("Set up the arisan", "Atur arisan"),
        description: t(
          "The organizer sets the name, USDC contribution, member cap, and round length. Everyone sees the same rules before joining.",
          "Pengurus menetapkan nama arisan, nilai iuran USDC, jumlah anggota, dan durasi periode. Semua peserta melihat aturan yang sama sebelum bergabung."
        ),
      },
      {
        icon: Users,
        title: t("Invite members", "Undang anggota"),
        description: t(
          "Share the invite link. Members join with their Solana wallet and lock a collateral deposit on-chain, so the member list lives in one place — not scattered across chats.",
          "Bagikan tautan undangan. Anggota bergabung dengan dompet Solana dan mengunci jaminan on-chain, sehingga daftar peserta terpusat — tidak tersebar di banyak chat."
        ),
      },
      {
        icon: Wallet,
        title: t("Contributions are recorded", "Kontribusi tercatat"),
        description: t(
          "Every USDC deposit goes to the program vault and is verified through Solana RPC before it enters the round history. The dashboard shows who has paid and the collective total in real time.",
          "Setiap setoran USDC dikirim ke vault program dan diverifikasi lewat RPC Solana sebelum masuk ke riwayat periode. Dashboard menampilkan siapa sudah bayar dan total kolektif secara real-time."
        ),
      },
      {
        icon: Shuffle,
        title: t("Run the draw", "Jalankan pengundian"),
        description: t(
          "The turn order is shuffled on-chain when the group starts. Each round, the program picks the next eligible member — nobody, including the organizer, can choose the winner.",
          "Urutan giliran diacak on-chain saat grup dimulai. Setiap periode, program memilih anggota berikutnya yang memenuhi syarat — tidak ada yang bisa memilih pemenang, termasuk pengurus."
        ),
      },
      {
        icon: BadgeCheck,
        title: t("Payout & reporting", "Distribusi & laporan"),
        description: t(
          "The winner receives the pool straight from the vault, members are notified, and every transaction links to Solana Explorer. No manual reports needed.",
          "Pemenang menerima dana langsung dari vault, anggota mendapat notifikasi, dan setiap transaksi tertaut ke Solana Explorer. Pengurus tidak perlu menyusun laporan manual."
        ),
      },
    ],
    roles: [
      {
        key: "organizer",
        title: t("Organizer", "Pengurus"),
        items: [
          t("Create the group and set its rules", "Membuat grup dan menetapkan aturannya"),
          t("Start the group once members have joined", "Memulai grup setelah anggota bergabung"),
          t("Close rounds and trigger payouts", "Menutup periode dan memicu pembayaran"),
          t("See the full activity history", "Melihat riwayat aktivitas lengkap"),
        ],
      },
      {
        key: "member",
        title: t("Member", "Anggota"),
        items: [
          t("See your own and the group's payment status", "Melihat status iuran sendiri dan kolektif"),
          t("Get payment reminders", "Menerima pengingat pembayaran"),
          t("Access the draw history", "Mengakses riwayat pengundian"),
          t("Take part without relying on chat groups", "Berpartisipasi tanpa ketergantungan pada chat"),
        ],
      },
    ],
  };
}

export default function HowItWorksPage() {
  const { phases, roles } = getContent();
  return (
    <>
      <section className="border-b border-border bg-mint/30">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <p className="text-sm font-semibold text-primary">{t("How it works", "Cara Kerja")}</p>
          <h1 className="mt-2 max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {t("From invite to draw — in one flow", "Dari undangan hingga pengundian — dalam satu alur")}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted leading-relaxed">
            {t(
              "KOCOK brings an arisan's rules, payments, and draws together so every member can verify the facts — without WhatsApp group drama.",
              "KOCOK menyatukan aturan, pembayaran, dan pengundian arisan agar setiap anggota bisa memverifikasi fakta — tanpa drama di grup WhatsApp."
            )}
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="text-2xl font-bold text-foreground">
            {t("Five stages", "Lima fase operasional")}
          </h2>
          <p className="mt-2 max-w-xl text-muted">
            {t(
              "This flow applies to recurring arisan with fixed rounds — the most common format in Indonesian communities.",
              "Alur ini berlaku untuk arisan berkala dengan periode tetap — pola yang paling umum di komunitas Indonesia."
            )}
          </p>
          <ol className="mt-12 space-y-0">
            {phases.map((phase, index) => (
              <li
                key={phase.title}
                className="relative flex gap-6 border-l border-border pb-12 pl-8 last:pb-0"
              >
                <span
                  className="absolute -left-3 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-white"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-mint">
                  <phase.icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">
                    {phase.title}
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                    {phase.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-2">
            {roles.map((role) => (
              <div
                key={role.key}
                className="rounded-2xl border border-border bg-background p-8"
              >
                <div className="flex items-center gap-3">
                  {role.key === "organizer" ? (
                    <Handshake className="h-5 w-5 text-primary" />
                  ) : (
                    <Eye className="h-5 w-5 text-primary" />
                  )}
                  <h3 className="text-xl font-semibold">{role.title}</h3>
                </div>
                <ul className="mt-5 space-y-3 text-sm text-muted">
                  {role.items.map((item) => (
                    <li key={item} className="flex gap-2 text-foreground">
                      <LineChart className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            {t("Start your first arisan", "Mulai arisan pertama Anda")}
          </h2>
          <p className="mt-3 max-w-md text-white/85">
            {t(
              "Sign up free, create an arisan, and give members transparency from the first round.",
              "Daftar gratis, buat arisan, dan ajak anggota melihat transparansi dari periode pertama."
            )}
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