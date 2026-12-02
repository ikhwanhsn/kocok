import { getLocale } from "@/i18n";

/**
 * The API and stored notifications are written in Bahasa Indonesia. When the
 * UI is in English, translate known messages here at display time so the
 * server and database stay single-language.
 */
const EXACT: Record<string, string> = {
  "Permintaan gagal": "Request failed",
  "Validasi gagal": "Validation failed",
  "Terjadi kesalahan internal": "Something went wrong on our side",
  "Hubungkan Phantom/Solflare dulu": "Connect Phantom/Solflare first",
  "Hubungkan Phantom/Solflare untuk transaksi on-chain": "Connect Phantom/Solflare for on-chain transactions",
  "Grup belum punya alamat on-chain": "This group has no on-chain address yet",
  "Grup belum diinisialisasi on-chain": "This group hasn't been initialized on-chain",
  "Grup pembayaran tidak ditemukan": "Payment group not found",
  "Round tidak ditemukan": "Round not found",
  "Round aktif tidak ditemukan": "No active round found",
  "Attestasi Pollar tidak valid": "Invalid Pollar attestation",
  "Attestasi Pollar kedaluwarsa": "Pollar attestation expired",
  "Grup tidak ditemukan": "Group not found",
  "Token Pollar tidak valid atau kedaluwarsa.": "Pollar token is invalid or expired.",
  "Token sesi Pollar wajib disertakan.": "A Pollar session token is required.",
  "Sesi tidak valid": "Invalid session",
  "Pesan autentikasi tidak cocok": "Authentication message doesn't match",
  "Nonce tidak valid atau kedaluwarsa": "Nonce is invalid or expired",
  "Email atau kata sandi salah": "Incorrect email or password",
  "Alamat dompet tidak valid": "Invalid wallet address",
  "Winner pada event PayoutCompleted tidak cocok": "Winner in the PayoutCompleted event doesn't match",
  "Verifikasi tanda tangan gagal": "Signature verification failed",
  "Undian untuk round ini sudah diproses atau sedang berjalan": "The draw for this round is already processed or in progress",
  "Transaksi tidak melibatkan program KOCOK": "The transaction doesn't involve the KOCOK program",
  "Transaksi tidak ditemukan di Solana": "Transaction not found on Solana",
  "Transaksi tidak ditandatangani oleh dompet anggota yang terhubung": "The transaction wasn't signed by the member's linked wallet",
  "Transaksi on-chain gagal": "On-chain transaction failed",
  "Tanggal mulai tidak valid": "Invalid start date",
  "State OAuth tidak valid": "Invalid OAuth state",
  "State OAuth tidak ada": "Missing OAuth state",
  "Skor pengguna bersifat privat": "This user's score is private",
  "Signature payout sudah dipakai round lain": "This payout signature was already used for another round",
  "Round tidak menerima kontribusi": "This round isn't accepting contributions",
  "Round pada event tidak cocok": "Round in the event doesn't match",
  "Pemenang belum tersedia": "Winner not available yet",
  "Pemenang on-chain belum ditetapkan": "On-chain winner not settled yet",
  "Pembayaran tidak ditemukan": "Payment not found",
  "PKCE verifier tidak ditemukan": "PKCE verifier not found",
  "Nominal iuran USDC tidak valid": "Invalid USDC contribution amount",
  "Member pada event tidak cocok dengan dompet terhubung": "Member in the event doesn't match the linked wallet",
  "Maksimal 20 anggota on-chain (batas turn_order)": "At most 20 members on-chain (turn-order limit)",
  "Kontribusi untuk round ini sudah dikonfirmasi": "Contribution for this round is already confirmed",
  "Kode OAuth tidak ada": "Missing OAuth code",
  "Kapasitas anggota penuh": "The group is full",
  "KOCOK_PROGRAM_ID belum dikonfigurasi": "KOCOK_PROGRAM_ID is not configured",
  "Hanya organizer yang dapat mengonfirmasi initialize": "Only the organizer can confirm initialization",
  "Hanya organizer yang dapat melakukan aksi ini": "Only the organizer can do this",
  "Grup tidak menerima anggota baru": "This group isn't accepting new members",
  "Grup sudah dimulai atau tidak dalam status Open": "The group has already started or isn't open",
  "Group PDA tidak cocok dengan seed grup": "Group PDA doesn't match the group seed",
  "Gagal menukar kode Google OAuth": "Couldn't exchange the Google OAuth code",
  "Gagal membaca profil Google": "Couldn't read the Google profile",
  "Frekuensi tidak valid": "Invalid frequency",
  "Format signature atau pubkey tidak valid": "Invalid signature or public key format",
  "Email sudah terdaftar": "This email is already registered",
  "Dompet ini sudah terdaftar di grup": "This wallet is already in the group",
  "Anda sudah menjadi anggota grup ini": "You're already a member of this group",
  "Anda bukan anggota aktif grup ini": "You're not an active member of this group",
  "Akun group tidak dimiliki program KOCOK": "The group account isn't owned by the KOCOK program",
  "Akun group on-chain belum ada setelah konfirmasi": "The on-chain group account doesn't exist after confirmation",
  "Wallet tidak mendukung signTransaction.": "This wallet doesn't support signTransaction.",
  "Dompet Pollar managed tidak dapat menandatangani transaksi program. Hubungkan Phantom/Solflare.":
    "The managed Pollar wallet can't sign program transactions. Connect Phantom/Solflare.",
  "Dompet Solana Pollar belum siap. Aktifkan Solana di dashboard Pollar.":
    "The Pollar Solana wallet isn't ready. Enable Solana in the Pollar dashboard.",
  "Pollar signTransaction gagal": "Pollar signTransaction failed",
  "Sesi Pollar tidak ditemukan. Login Pollar dulu sebelum menautkan dompet.":
    "No Pollar session found. Sign in with Pollar before linking a wallet.",
  "Gagal menandatangani pesan dengan Pollar (atur POLLAR_SECRET_KEY).":
    "Couldn't sign the message with Pollar (set POLLAR_SECRET_KEY).",
  "Nama kosong — tidak ada yang dicek.": "Empty name — nothing to check.",
  // Notification titles
  "Kontribusi dikonfirmasi": "Contribution confirmed",
  "Undian diminta": "Draw requested",
  "Hasil undian": "Draw result",
  "Payout selesai": "Payout complete",
  "Anggota baru bergabung": "New member joined",
  "Berhasil bergabung": "Joined successfully",
  "Arisan dimulai": "Group started",
  "Arisan selesai": "Group completed",
  "Putaran berikutnya": "Next round",
  "Undangan bergabung": "Invitation to join",
  "Pengingat pembayaran": "Payment reminder",
};

const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^Pembayaran round (\d+) untuk (.+) telah diverifikasi on-chain\.$/, (r, g) => `Round ${r} payment for ${g} was verified on-chain.`],
  [/^Pengundian round (\d+) untuk (.+) siap di-settle on-chain \(provider: (.+)\)\.$/, (r, g, p) => `The round ${r} draw for ${g} is ready to settle on-chain (provider: ${p}).`],
  [/^Pemenang round (\d+): (.+)\.$/, (r, w) => `Round ${r} winner: ${w}.`],
  [/^Payout round (\d+) untuk (.+) telah diverifikasi on-chain\.$/, (r, g) => `Round ${r} payout for ${g} was verified on-chain.`],
  [/^Selamat (.+)! Arisan (.+) putaran (\d+) telah dibayarkan\.$/, (w, g, r) => `Congratulations ${w}! ${g} round ${r} has been paid out.`],
  [/^(.+) bergabung ke (.+)\.$/, (u, g) => `${u} joined ${g}.`],
  [/^Anda bergabung ke (.+)\.$/, (g) => `You joined ${g}.`],
  [/^(.+) sudah dimulai\. Bayar iuran putaran 1 sebelum jatuh tempo\.$/, (g) => `${g} has started. Pay your round 1 contribution before the due date.`],
  [/^(.+) telah selesai seluruh putarannya\.$/, (g) => `${g} has completed all its rounds.`],
  [/^Putaran (\d+) untuk (.+) sudah dibuka\.$/, (r, g) => `Round ${r} for ${g} is now open.`],
  [/^(.+) mengundangmu ke sebuah arisan KOCOK\.$/, (u) => `${u} invited you to a KOCOK arisan.`],
  [/^Iuran (.+) round (\d+) belum dikonfirmasi\.$/, (g, r) => `Your ${g} round ${r} contribution hasn't been confirmed.`],
  [/^Ditemukan (\d+) indikasi pemberitaan\/peringatan terkait “(.+)”\. Verifikasi manual sebelum bergabung\.$/, (n, q) => `Found ${n} news reports/warnings related to “${q}”. Verify manually before joining.`],
  [/^Tidak ada sinyal peringatan kuat untuk “(.+)” dari pencarian singkat\.$/, (q) => `No strong warning signals for “${q}” from a quick search.`],
  [/^Event (\w+) tidak ditemukan di log transaksi$/, (e) => `${e} event not found in the transaction logs`],
  [/^Group PDA pada event (\w+) tidak cocok$/, (e) => `Group PDA in the ${e} event doesn't match`],
  [/^Round pada event (\w+) tidak cocok$/, (e) => `Round in the ${e} event doesn't match`],
  [/^Member pada event (\w+) tidak cocok dengan dompet terhubung$/, (e) => `Member in the ${e} event doesn't match the linked wallet`],
];

/** Translate a server/DB message for display when the UI is in English. */
export function translateServerText(text: string | null | undefined): string {
  if (!text) return text ?? "";
  if (getLocale() !== "en") return text;
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [re, fn] of PATTERNS) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  return text;
}
