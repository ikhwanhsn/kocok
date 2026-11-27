import type { AppNotification } from "@/types/notification";

export const notifications: AppNotification[] = [
  {
    id: "n1",
    type: "payment_reminder",
    title: "Pengingat pembayaran",
    message:
      "Iuran Arisan Ibu Semarang periode 5 jatuh tempo 25 November. Pastikan sudah dibayar.",
    date: "2025-11-22T08:00:00",
    read: false,
    arisanId: "arisan-ibu-semarang",
    actionLabel: "Bayar sekarang",
  },
  {
    id: "n2",
    type: "draw_announcement",
    title: "Pengundian segera dimulai",
    message:
      "Pengundian Arisan Ibu Semarang periode 5 dijadwalkan 28 November 2025.",
    date: "2025-11-21T10:00:00",
    read: false,
    arisanId: "arisan-ibu-semarang",
    actionLabel: "Lihat detail",
    hasVoice: true,
  },
  {
    id: "n3",
    type: "contribution_confirm",
    title: "Kontribusi berhasil dicatat",
    message:
      "Pembayaran Rp250.000 untuk Arisan Ibu Semarang telah dikonfirmasi.",
    date: "2025-11-20T09:32:00",
    read: true,
    arisanId: "arisan-ibu-semarang",
  },
  {
    id: "n4",
    type: "group_invite",
    title: "Undangan bergabung",
    message:
      "Siti Rahayu mengundangmu ke grup Arisan RT 05 Pedurungan.",
    date: "2025-11-19T15:20:00",
    read: false,
    actionLabel: "Lihat undangan",
  },
  {
    id: "n5",
    type: "group_update",
    title: "Anggota baru bergabung",
    message: "Yuni Astuti bergabung ke Arisan Ibu Semarang.",
    date: "2025-11-18T11:00:00",
    read: true,
    arisanId: "arisan-ibu-semarang",
  },
  {
    id: "n6",
    type: "voice",
    title: "Pengumuman suara tersedia",
    message:
      "Hasil pengundian periode 4 Arisan Ibu Semarang tersedia dalam format suara.",
    date: "2025-10-01T14:05:00",
    read: true,
    arisanId: "arisan-ibu-semarang",
    hasVoice: true,
    actionLabel: "Putar pengumuman",
  },
  {
    id: "n7",
    type: "contribution_confirm",
    title: "Kontribusi berhasil dicatat",
    message:
      "Pembayaran Rp100.000 untuk Komunitas Mahasiswa UNDIP telah dikonfirmasi.",
    date: "2025-11-17T11:05:00",
    read: true,
    arisanId: "arisan-undip",
  },
];
