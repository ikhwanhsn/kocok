"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { LanguageToggle } from "@/components/shared/language-toggle";

const getLinks = () => [
  { href: "/how-it-works", label: t("How it works", "Cara Kerja") },
  { href: "/security", label: t("Security", "Keamanan") },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const links = getLinks();

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-[#F8F8F4]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 md:flex">
          <LanguageToggle />
          <Button variant="ghost" asChild>
            <Link href="/login">{t("Log in", "Masuk")}</Link>
          </Button>
          <Button asChild>
            <Link href="/register">{t("Start an arisan", "Mulai Arisan")}</Link>
          </Button>
        </div>
        <div className="flex items-center gap-2 md:hidden">
        <LanguageToggle />
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? t("Close menu", "Tutup menu") : t("Open menu", "Buka menu")}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        </div>
      </div>
      <div
        className={cn(
          "border-t border-border bg-surface md:hidden",
          open ? "block" : "hidden"
        )}
      >
        <div className="flex flex-col gap-1 px-4 py-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-mint"
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
            <Button variant="outline" asChild>
              <Link href="/login">{t("Log in", "Masuk")}</Link>
            </Button>
            <Button asChild>
              <Link href="/register">{t("Start an arisan", "Mulai Arisan")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
