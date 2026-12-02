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
import { t } from "@/i18n";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const getNavItems = (): NavItem[] => [
  { href: "/app", label: t("Overview", "Ringkasan"), icon: LayoutDashboard },
  { href: "/app/arisan", label: t("My groups", "Arisan Saya"), icon: Users },
  { href: "/app/explore", label: t("Explore", "Jelajahi Arisan"), icon: Compass },
  { href: "/app/payments", label: t("Payments", "Pembayaran"), icon: CreditCard },
  { href: "/app/score", label: "Skor Arisan", icon: Sparkles },
  { href: "/app/notifications", label: t("Notifications", "Notifikasi"), icon: Bell },
  { href: "/app/settings", label: t("Settings", "Pengaturan"), icon: Settings },
];
