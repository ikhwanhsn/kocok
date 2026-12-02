"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/shared/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getNavItems } from "@/components/dashboard/nav-items";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { t } from "@/i18n";

export function Sidebar() {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  return (
    <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-16 items-center border-b border-border px-5">
        <Logo href="/app" />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {getNavItems().map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-mint text-primary"
                  : "text-muted hover:bg-[#f3f5f3] hover:text-foreground"
              )}
            >
              <Icon className="h-4.5 w-4.5" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 rounded-xl bg-[#F8F8F4] px-3 py-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback>{user.avatar}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{t("Score", "Skor")} {user.skorArisan}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
