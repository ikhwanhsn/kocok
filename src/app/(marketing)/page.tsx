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
import { Badge } from "@/components/ui/badge";

const trustItems = [
  { label: "Transparansi di setiap transaksi", icon: FileCheck2 },
  { label: "Pengundian yang dapat diverifikasi", icon: Scale },
  { label: "Riwayat kontribusi tercatat", icon: ShieldCheck },
];

const problems = [
  {
    title: "Pembayaran sulit dipantau",
    description:
      "Catatan di buku atau chat mudah hilang. Sulit membuktikan siapa sudah bayar dan siapa belum.",
  },
  {
    title: "Pengundian kurang transparan",
    description:
      "Keputusan pengurus sering dipertanyakan. Tanpa bukti yang bisa dicek, kepercayaan mudah retak.",
  },
  {
    title: "Riwayat kontribusi berantakan",
    description:
      "Tanpa catatan yang rapi, sulit menilai konsistensi anggota dan mendamaikan perbedaan pendapat.",
  },
];

const solutions = [
  {
    title: "Pantau kontribusi secara real-time",
    description:
      "Setiap pembayaran tercatat jelas. Semua anggota melihat progress yang sama tanpa saling menanyakan.",
  },
  {
    title: "Pengundian yang bisa diverifikasi",
    description:
      "Hasil undian dilengkapi jejak verifikasi. Anggota dapat memeriksa prosesnya, bukan hanya menerima pengumuman.",
  },
  {
    title: "Riwayat yang rapi dan konsisten",
    description:
      "Skor Arisan merangkum ketepatan dan konsistensi kontribusi sebagai indikator internal komunitas.",
  },
];

const steps = [
  {
    step: "01",
    title: "Buat atau bergabung ke grup",
    description:
      "Tetapkan iuran, jumlah anggota, dan jadwal. Undang peserta — semua aturan terlihat sejak awal.",
    icon: Users,
  },
  {
    step: "02",
    title: "Catat dan pantau kontribusi",
    description:
      "Setiap pembayaran masuk ke dashboard. Lihat progress kolektif tanpa menanyakan satu per satu.",
    icon: Wallet,
  },
  {
    step: "03",
    title: "Lakukan pengundian transparan",
    description:
      "Pengundian dijalankan dengan proses yang dapat diaudit. Pemenang dan riwayat tersimpan untuk semua anggota.",
    icon: BadgeCheck,
  },
];

const features = [
  {
    title: "Transparent Contributions",
    description:
      "Setiap iuran tercatat dengan status, tanggal, dan referensi yang bisa dilihat anggota.",
    icon: TrendingUp,
  },
  {
    title: "Verifiable Draw",
    description:
      "Pengundian dilengkapi jejak verifikasi agar hasilnya dapat diperiksa bersama.",
    icon: Scale,
  },
  {
    title: "Smart Escrow",
    description:
      "Dana kolektif ditahan sampai syarat periode terpenuhi — kemampuan demo untuk rilis mendatang.",
    icon: HandCoins,
    upcoming: true,
  },
  {
    title: "Voice Announcements",
    description:
      "Pengumuman hasil undian dalam suara Bahasa Indonesia agar mudah dibagikan ke grup.",
    icon: Bell,
  },
  {
    title: "Skor Arisan",
    description:
      "Indikator internal konsistensi kontribusi — bukan skor kredit resmi.",
    icon: Fingerprint,
  },
  {
    title: "Group Management",
    description:
      "Kelola anggota, aturan, undangan, dan aktivitas grup dalam satu tempat yang rapi.",
    icon: Users,
  },
];

export default function HomePage() {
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
            ARISAN DIGITAL YANG LEBIH TERPERCAYA
          </p>
          <p className="mt-5 text-sm font-bold tracking-tight text-primary">
            KOCOK
          </p>
          <h1 className="mt-2 text-4xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem]">
            Arisan, Tanpa Perlu Sekadar Percaya.
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Kelola arisan bersama dengan lebih transparan. Setiap kontribusi
            tercatat, setiap pengundian dapat diverifikasi, dan semua anggota
            tahu ke mana uang mereka pergi.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" asChild>
              <Link href="/register">
                Mulai Arisan
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/how-it-works">Pelajari Cara Kerjanya</Link>
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-muted">
            <Sparkles className="h-4 w-4 text-success" />
            Gratis dicoba di Solana Devnet — USDC uji coba, tanpa uang sungguhan.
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
            Arisan seharusnya menyatukan, bukan membuat khawatir.
          </h2>
          <p className="mt-3 text-muted">
            Arisan tradisional mengandalkan kepercayaan pribadi. Saat skala
            bertambah, celah kecil bisa menjadi konflik besar.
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
            Bagaimana KOCOK menjawabnya
          </h2>
          <p className="mt-3 text-muted">
            Setiap masalah klasik arisan punya jawaban yang jelas, dapat dilihat
            semua anggota, dan siap diaudit bersama.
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
            Cara kerja dalam 3 langkah
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-muted">
            Mulai dari nol dalam hitungan menit. Tidak perlu spreadsheet
            terpisah atau grup chat yang berantakan.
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
              Lihat penjelasan lengkap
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
            Fitur untuk arisan yang lebih rapi
          </h2>
          <p className="mt-3 text-muted">
            Semua yang Anda butuhkan untuk mengelola arisan modern — dengan
            roadmap fitur finansial yang lebih dalam.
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
                {feature.upcoming ? (
                  <Badge
                    variant="outline"
                    className="shrink-0 border-primary/30 text-primary"
                  >
                    Segera
                  </Badge>
                ) : null}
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
            <p className="text-sm font-semibold text-primary">Keamanan</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
              Kepercayaan yang bisa diperiksa.
            </h2>
            <p className="mt-4 text-muted leading-relaxed">
              KOCOK menampilkan catatan kontribusi dan proses pengundian yang
              dapat diverifikasi. Transparansi membantu mengurangi ketidakpastian
              — tanpa mengklaim menghilangkan seluruh risiko penipuan atau
              menjamin keamanan finansial absolut.
            </p>
            <Button className="mt-6" variant="outline" asChild>
              <Link href="/security">
                Pelajari keamanan
                <Lock className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <ul className="space-y-4 rounded-2xl border border-border bg-mint/30 p-6">
            {[
              "Enkripsi TLS untuk semua koneksi",
              "Sesi aman dan kontrol akses berbasis peran",
              "Log aktivitas untuk transparansi pengurus",
              "Pemantauan insiden dan pembaruan rutin",
            ].map((text) => (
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
            Skor Arisan — riwayat kontribusi yang mencerminkan konsistensi
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Skor Arisan adalah indikator internal berdasarkan ketepatan waktu,
            konsistensi kontribusi, dan penyelesaian kelompok. Ini membantu
            komunitas melihat pola partisipasi — bukan skor kredit resmi, bukan
            jaminan kelayakan kredit, dan tidak diakui oleh bank.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Dalam versi demo ini, perhitungan menggunakan data tiruan. Fitur
            produksi akan menyesuaikan kebijakan privasi dan persetujuan
            anggota.
          </p>
        </div>
      </div>
    </section>

    <section className="bg-primary">
      <div className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6 lg:py-20">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Mulai arisan yang lebih transparan hari ini.
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base text-white/85">
          Buat arisan pertama Anda dan ajak anggota melihat transparansi dari
          hari pertama.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            size="lg"
            className="bg-white text-primary hover:bg-mint"
            asChild
          >
            <Link href="/register">Mulai Arisan</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
            asChild
          >
            <Link href="/login">Saya sudah punya akun</Link>
          </Button>
        </div>
      </div>
    </section>
  </>
  );
}