"use client";

import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  ChevronRight,
  FileCheck2,
  Fingerprint,
  HandCoins,
  Lock,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { HeroMockup } from "@/components/marketing/hero-mockup";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

function getContent() {
  return {
    trustItems: [
      { label: t("Transparency in every transaction", "Transparansi di setiap transaksi"), icon: FileCheck2 },
      { label: t("Verifiable draws", "Pengundian yang dapat diverifikasi"), icon: Scale },
      { label: t("Recorded contribution history", "Riwayat kontribusi tercatat"), icon: ShieldCheck },
    ],
    problems: [
      {
        title: t("Payments are hard to track", "Pembayaran sulit dipantau"),
        description: t(
          "Notes in a book or a chat get lost. It's hard to prove who has paid and who hasn't.",
          "Catatan di buku atau chat mudah hilang. Sulit membuktikan siapa sudah bayar dan siapa belum."
        ),
      },
      {
        title: t("Draws lack transparency", "Pengundian kurang transparan"),
        description: t(
          "Organizers' decisions get questioned. Without proof anyone can check, trust cracks easily.",
          "Keputusan pengurus sering dipertanyakan. Tanpa bukti yang bisa dicek, kepercayaan mudah retak."
        ),
      },
      {
        title: t("Messy contribution history", "Riwayat kontribusi berantakan"),
        description: t(
          "Without clean records, it's hard to judge members' consistency or settle disagreements.",
          "Tanpa catatan yang rapi, sulit menilai konsistensi anggota dan mendamaikan perbedaan pendapat."
        ),
      },
    ],
    solutions: [
      {
        title: t("Track contributions in real time", "Pantau kontribusi secara real-time"),
        description: t(
          "Every payment is clearly recorded. All members see the same progress without chasing each other.",
          "Setiap pembayaran tercatat jelas. Semua anggota melihat progress yang sama tanpa saling menanyakan."
        ),
      },
      {
        title: t("Draws anyone can verify", "Pengundian yang bisa diverifikasi"),
        description: t(
          "Every draw leaves an on-chain trail. Members can check the process, not just accept an announcement.",
          "Hasil undian dilengkapi jejak verifikasi. Anggota dapat memeriksa prosesnya, bukan hanya menerima pengumuman."
        ),
      },
      {
        title: t("Clean, consistent history", "Riwayat yang rapi dan konsisten"),
        description: t(
          "Skor Arisan summarizes punctuality and consistency as an internal community indicator.",
          "Skor Arisan merangkum ketepatan dan konsistensi kontribusi sebagai indikator internal komunitas."
        ),
      },
    ],
    steps: [
      {
        step: "01",
        title: t("Create or join a group", "Buat atau bergabung ke grup"),
        description: t(
          "Set the contribution, member count, and schedule. Invite members — every rule is visible from day one.",
          "Tetapkan iuran, jumlah anggota, dan jadwal. Undang peserta — semua aturan terlihat sejak awal."
        ),
        icon: Users,
      },
      {
        step: "02",
        title: t("Contribute and track progress", "Catat dan pantau kontribusi"),
        description: t(
          "Every USDC deposit lands on your dashboard. See collective progress without asking one by one.",
          "Setiap pembayaran masuk ke dashboard. Lihat progress kolektif tanpa menanyakan satu per satu."
        ),
        icon: Wallet,
      },
      {
        step: "03",
        title: t("Run a transparent draw", "Lakukan pengundian transparan"),
        description: t(
          "The draw runs on-chain and can be audited. Winners and history are saved for every member.",
          "Pengundian dijalankan dengan proses yang dapat diaudit. Pemenang dan riwayat tersimpan untuk semua anggota."
        ),
        icon: BadgeCheck,
      },
    ],
    features: [
      {
        title: t("Transparent Contributions", "Kontribusi Transparan"),
        description: t(
          "Every contribution is recorded with status, date, and a reference members can look up.",
          "Setiap iuran tercatat dengan status, tanggal, dan referensi yang bisa dilihat anggota."
        ),
        icon: TrendingUp,
      },
      {
        title: t("Verifiable Draw", "Pengundian Terverifikasi"),
        description: t(
          "Draws come with a verification trail so results can be checked together.",
          "Pengundian dilengkapi jejak verifikasi agar hasilnya dapat diperiksa bersama."
        ),
        icon: Scale,
      },
      {
        title: t("Smart Escrow", "Smart Escrow"),
        description: t(
          "Contributions and collateral sit in a Solana program vault — not the organizer's bank account — and only go to the winner under on-chain rules.",
          "Iuran dan jaminan disimpan di vault program Solana — bukan di rekening pengurus — dan hanya keluar ke pemenang sesuai aturan on-chain."
        ),
        icon: HandCoins,
      },
      {
        title: t("Voice Announcements", "Pengumuman Suara"),
        description: t(
          "Draw results announced by voice in Bahasa Indonesia, easy to share with the group.",
          "Pengumuman hasil undian dalam suara Bahasa Indonesia agar mudah dibagikan ke grup."
        ),
        icon: Bell,
      },
      {
        title: "Skor Arisan",
        description: t(
          "An internal indicator of contribution consistency — not an official credit score.",
          "Indikator internal konsistensi kontribusi — bukan skor kredit resmi."
        ),
        icon: Fingerprint,
      },
      {
        title: t("Group Management", "Manajemen Grup"),
        description: t(
          "Manage members, rules, invites, and group activity in one tidy place.",
          "Kelola anggota, aturan, undangan, dan aktivitas grup dalam satu tempat yang rapi."
        ),
        icon: Users,
      },
    ],
    securityPoints: [
      t("TLS encryption for every connection", "Enkripsi TLS untuk semua koneksi"),
      t("Secure sessions and role-based access control", "Sesi aman dan kontrol akses berbasis peran"),
      t("Activity log for organizer transparency", "Log aktivitas untuk transparansi pengurus"),
      t("Open-source program, verifiable on Solana Explorer", "Program open source, dapat diverifikasi di Solana Explorer"),
    ],
  };
}

export default function HomePage() {
  const { trustItems, problems, solutions, steps, features, securityPoints } = getContent();
  return (
  <>
    <section className="relative overflow-hidden border-b border-border">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,var(--kocok-mint),transparent)]"
        aria-hidden
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <div className="animate-fade-in">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
            {t("A MORE TRUSTWORTHY DIGITAL ARISAN", "ARISAN DIGITAL YANG LEBIH TERPERCAYA")}
          </p>
          <p className="mt-5 text-sm font-bold tracking-tight text-primary">
            KOCOK
          </p>
          <h1 className="mt-2 text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem]">
            {t("Arisan, without blind trust.", "Arisan, Tanpa Perlu Sekadar Percaya.")}
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            {t(
              "Run your arisan together, transparently. Every contribution is recorded, every draw is verifiable, and every member knows where their money goes.",
              "Kelola arisan bersama dengan lebih transparan. Setiap kontribusi tercatat, setiap pengundian dapat diverifikasi, dan semua anggota tahu ke mana uang mereka pergi."
            )}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" asChild>
              <Link href="/register">
                {t("Start an arisan", "Mulai Arisan")}
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/how-it-works">{t("See how it works", "Pelajari Cara Kerjanya")}</Link>
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted">
            <Sparkles className="h-4 w-4 text-success" />
            {t("Free to try on Solana Devnet — test USDC, no real money.", "Gratis dicoba di Solana Devnet — USDC uji coba, tanpa uang sungguhan.")}
          </p>
        </div>
        <div className="animate-fade-in lg:justify-self-end">
          <HeroMockup />
        </div>
      </div>
    </section>

    <section className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-6 px-4 py-8 sm:px-6">
        {trustItems.map(({ label, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <Icon className="h-4 w-4 text-primary" aria-hidden />
            {label}
          </div>
        ))}
      </div>
    </section>

    <section className="border-b border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {t("Arisan should bring people together, not cause worry.", "Arisan seharusnya menyatukan, bukan membuat khawatir.")}
          </h2>
          <p className="mt-3 text-muted">
            {t(
              "Traditional arisan runs on personal trust. As groups grow, small gaps turn into big conflicts.",
              "Arisan tradisional mengandalkan kepercayaan pribadi. Saat skala bertambah, celah kecil bisa menjadi konflik besar."
            )}
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {problems.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
            >
              <h3 className="text-lg font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="border-b border-border bg-mint/40">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {t("How KOCOK solves it", "Bagaimana KOCOK menjawabnya")}
          </h2>
          <p className="mt-3 text-muted">
            {t(
              "Every classic arisan problem gets a clear answer that every member can see and audit together.",
              "Setiap masalah klasik arisan punya jawaban yang jelas, dapat dilihat semua anggota, dan siap diaudit bersama."
            )}
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {solutions.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-border bg-surface p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint">
                <ChevronRight className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="border-b border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {t("How it works in 3 steps", "Cara kerja dalam 3 langkah")}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            {t(
              "Get started in minutes. No separate spreadsheets or messy group chats.",
              "Mulai dari nol dalam hitungan menit. Tidak perlu spreadsheet terpisah atau grup chat yang berantakan."
            )}
          </p>
        </div>
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map((item) => (
            <article
              key={item.step}
              className="relative rounded-2xl border border-border bg-surface p-6"
            >
              <span className="text-xs font-bold text-primary">{item.step}</span>
              <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-xl bg-mint">
                <item.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.description}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button variant="secondary" asChild>
            <Link href="/how-it-works">
              {t("See the full walkthrough", "Lihat penjelasan lengkap")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>

    <section id="fitur" className="border-b border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground">
            {t("Features for a better-run arisan", "Fitur untuk arisan yang lebih rapi")}
          </h2>
          <p className="mt-3 text-muted">
            {t(
              "Everything you need to run a modern arisan — with deeper financial features on the roadmap.",
              "Semua yang Anda butuhkan untuk mengelola arisan modern — dengan roadmap fitur finansial yang lebih dalam."
            )}
          </p>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="flex flex-col rounded-2xl border border-border bg-background p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
              </div>
              <h3 className="mt-4 font-semibold text-foreground">
                {feature.title}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>

    <section className="border-b border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-primary">{t("Security", "Keamanan")}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
              {t("Trust you can verify.", "Kepercayaan yang bisa diperiksa.")}
            </h2>
            <p className="mt-4 text-muted leading-relaxed">
              {t(
                "KOCOK shows contribution records and a draw process anyone can verify. Transparency reduces uncertainty — without claiming to remove every fraud risk or guarantee absolute financial safety.",
                "KOCOK menampilkan catatan kontribusi dan proses pengundian yang dapat diverifikasi. Transparansi membantu mengurangi ketidakpastian — tanpa mengklaim menghilangkan seluruh risiko penipuan atau menjamin keamanan finansial absolut."
              )}
            </p>
            <Button className="mt-6" variant="outline" asChild>
              <Link href="/security">
                {t("Learn about security", "Pelajari keamanan")}
                <Lock className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ul className="space-y-4 rounded-2xl border border-border bg-mint/30 p-6">
            {securityPoints.map((text) => (
              <li key={text} className="flex items-start gap-3 text-sm">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span className="text-foreground">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>

    <section className="border-b border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-border bg-background p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-foreground">
            {t("Skor Arisan — a contribution history that reflects consistency", "Skor Arisan — riwayat kontribusi yang mencerminkan konsistensi")}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {t(
              "Skor Arisan is an internal indicator based on punctuality, contribution consistency, and group completion. It helps communities see participation patterns — it is not an official credit score, not a guarantee of creditworthiness, and not recognized by banks.",
              "Skor Arisan adalah indikator internal berdasarkan ketepatan waktu, konsistensi kontribusi, dan penyelesaian kelompok. Ini membantu komunitas melihat pola partisipasi — bukan skor kredit resmi, bukan jaminan kelayakan kredit, dan tidak diakui oleh bank."
            )}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {t(
              "The score is computed automatically from deposits confirmed on-chain — neither organizers nor the KOCOK team can edit it by hand.",
              "Skor dihitung otomatis dari setoran yang sudah terkonfirmasi on-chain — tidak bisa diubah manual oleh pengurus maupun tim KOCOK."
            )}
          </p>
        </div>
      </div>
    </section>

    <section className="bg-primary">
      <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:py-20">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {t("Start a more transparent arisan today.", "Mulai arisan yang lebih transparan hari ini.")}
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base text-white/85">
          {t(
            "Create your first arisan and give members transparency from day one.",
            "Buat arisan pertama Anda dan ajak anggota melihat transparansi dari hari pertama."
          )}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            size="lg"
            className="bg-white text-primary hover:bg-mint"
            asChild
          >
            <Link href="/register">{t("Start an arisan", "Mulai Arisan")}</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
            asChild
          >
            <Link href="/login">{t("I already have an account", "Saya sudah punya akun")}</Link>
          </Button>
        </div>
      </div>
    </section>
  </>
  );
}