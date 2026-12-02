"use client";

import { useLocale } from "@/i18n/provider";
import { LOCALES } from "@/i18n";
import { cn } from "@/lib/utils";

const LABELS = { en: "EN", id: "ID" } as const;
const NAMES = { en: "English", id: "Bahasa Indonesia" } as const;

export function LanguageToggle({ className }: { className?: string }) {
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="group"
      aria-label="Language / Bahasa"
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-surface p-0.5 text-xs font-semibold",
        className
      )}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => l !== locale && setLocale(l)}
          aria-pressed={locale === l}
          title={NAMES[l]}
          className={cn(
            "rounded-full px-2.5 py-1 transition-colors",
            locale === l
              ? "bg-primary text-white"
              : "text-muted hover:text-foreground"
          )}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
