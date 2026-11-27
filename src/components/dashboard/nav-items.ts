import {
  Bell,
  Compass,
  CreditCard,
  LayoutDashboard,
  Settings,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navItems: NavItem[] = [
  { href: "/app", label: "Overview", icon: LayoutDashboard },
  { href: "/app/arisan", label: "Arisan Saya", icon: Users },
  { href: "/app/explore", label: "Jelajahi Arisan", icon: Compass },
  { href: "/app/payments", label: "Pembayaran", icon: CreditCard },
  { href: "/app/score", label: "Skor Arisan", icon: Sparkles },
  { href: "/app/notifications", label: "Notifikasi", icon: Bell },
  { href: "/app/settings", label: "Pengaturan", icon: Settings },
];
