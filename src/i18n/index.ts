/**
 * Lightweight bilingual copy: English (default) and Bahasa Indonesia.
 *
 * Usage anywhere (components, toasts, validation messages):
 *   t("Create group", "Buat grup")
 *
 * The active locale lives in a module variable that only the client-side
 * LocaleProvider changes. The server and the first client render always use
 * English so hydration matches; the provider then applies the stored choice
 * and remounts the tree so every `t()` call picks it up.
 */
export type Locale = "en" | "id";

export const LOCALES: readonly Locale[] = ["en", "id"] as const;
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "kocok_lang";

let current: Locale = DEFAULT_LOCALE;

export function getLocale(): Locale {
  return current;
}

export function setCurrentLocale(locale: Locale) {
  current = locale;
}

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "id";
}

/** Pick the string for the active locale. */
export function t(en: string, id: string): string {
  return current === "id" ? id : en;
}

/** BCP-47 tag for Intl / date formatting. */
export function intlLocale(): string {
  return current === "id" ? "id-ID" : "en-US";
}

/** Zod error option whose message follows the active locale at parse time. */
export function msg(en: string, id: string) {
  return { error: () => t(en, id) };
}
