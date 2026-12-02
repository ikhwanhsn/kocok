import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Database,
  KeyRound,
  LockKeyhole,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Keamanan",
  description:
    "Prinsip keamanan KOCOK: enkripsi, kontrol akses, audit trail, dan praktik terbaik untuk arisan digital.",
};

const pillars = [
  {
    icon: LockKeyhole,
    title: "Enkripsi dalam perjalanan",
    description:
      "Semua komunikasi antara perangkat Anda dan layanan KOCOK dilindungi dengan TLS modern. Data sensitif tidak dikirim tanpa enkripsi.",
  },
  {
    icon: UserCheck,
    title: "Akses berbasis peran",
    description:
      "Pengurus dan anggota memiliki izin berbeda. Tindakan sensitif — seperti mengubah aturan atau memicu pengundian — dibatasi pada peran yang berwenang.",
  },
  {
    icon: Database,
    title: "Audit trail",
    description:
      "Perubahan penting dicatat dengan timestamp untuk membantu penyelesaian sengketa dan transparansi internal kelompok.",
  },
  {
    icon: KeyRound,
    title: "Autentikasi aman",
    description:
      "Sesi pengguna dikelola dengan praktik industri. Kami mendorong kata sandi kuat dan akan menambahkan opsi verifikasi tambahan di roadmap produksi.",
  },
  {
    icon: Server,
    title: "Infrastruktur terkelola",
    description:
      "Lingkungan hosting dirancang dengan pemisahan lingkungan, pemantauan, dan pembaruan keamanan berkala.",
  },
  {
    icon: ShieldAlert,
    title: "Respons insiden",
    description:
      "Proses dokumentasi untuk mendeteksi, mengevaluasi, dan menanggapi aktivitas mencurigakan — mengurangi dampak jika terjadi insiden.",
  },
];

const practices = [
  "Prinsip least-privilege pada layanan internal",
  "Validasi input di sisi klien dan server",
  "Pembatasan rate untuk mencegah penyalahgunaan API",
  "Backup dan pemulihan data sesuai kebijakan operasional",
  "Review kode dan dependency sebelum rilis",
];

export default function SecurityPage() {
  return (
    <>
      <section className="border-b border-border bg-mint/30">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Shield className="h-6 w-6 text-primary" />
          </div>
          <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Keamanan untuk dana dan kepercayaan kolektif
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted leading-relaxed">
            Arisan adalah uang bersama. KOCOK membangun lapisan teknis agar
            data, akses, dan riwayat keputusan dilindungi — sehingga
            transparansi tidak berarti mengekspos informasi sensitif secara
            sembarangan.
          </p>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="text-2xl font-bold text-foreground">Pilar keamanan</h2>
          <p className="mt-2 max-w-xl text-muted">
            Kerangka yang kami gunakan saat merancang fitur baru — dari dashboard
            hingga pengundian.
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
                Praktik operasional
              </h2>
              <p className="mt-3 text-muted leading-relaxed">
                Keamanan bukan hanya fitur — ini kebiasaan tim. Berikut
                komitmen yang kami terapkan dalam pengembangan KOCOK.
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
              Status rilis
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              KOCOK saat ini berjalan di Solana Devnet dengan USDC uji coba —
              tidak ada uang sungguhan yang dipertaruhkan. Program on-chain
              bersifat open source dan dapat diperiksa siapa pun. Audit keamanan
              independen akan dilakukan sebelum peluncuran di Mainnet.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Jika Anda menemukan celah keamanan, laporkan secara privat
              melalui{" "}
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
            Transparansi dimulai dari platform yang aman
          </h2>
          <p className="mt-3 max-w-md text-white/85">
            Gabung arisan digital dengan fondasi keamanan yang jelas.
          </p>
          <Button
            size="lg"
            className="mt-8 bg-white text-primary hover:bg-mint"
            asChild
          >
            <Link href="/register">
              Mulai Arisan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}