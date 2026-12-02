"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Settings, User } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuthStore } from "@/store/auth-store";
import { toast } from "sonner";
import { LanguageToggle } from "@/components/shared/language-toggle";
import { t } from "@/i18n";

export function Topbar({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    toast.success(t("You have signed out.", "Anda telah keluar."));
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">
          {title}
        </h1>
        {description && (
          <p className="hidden truncate text-sm text-muted sm:block">
            {description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <LanguageToggle className="hidden sm:inline-flex" />
        <Button variant="ghost" size="icon" asChild aria-label={t("Notifications", "Notifikasi")}>
          <Link href="/app/notifications">
            <Bell className="h-5 w-5" />
          </Link>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
            >
              <Avatar className="h-9 w-9">
                <AvatarFallback>{user.avatar}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <p className="font-semibold text-foreground">{user.name}</p>
              <p className="text-xs font-normal text-muted">{user.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/app/settings">
                <User className="mr-2 h-4 w-4" />
                {t("Profile", "Profil")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/app/settings">
                <Settings className="mr-2 h-4 w-4" />
                {t("Settings", "Pengaturan")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              {t("Sign out", "Keluar")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
