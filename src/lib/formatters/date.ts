import { format, formatDistanceToNow, parseISO } from "date-fns";
import { enUS, id } from "date-fns/locale";
import { getLocale, t } from "@/i18n";

function dateLocale() {
  return getLocale() === "id" ? id : enUS;
}

export function formatDate(date: string | Date, pattern?: string): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  const p = pattern ?? (getLocale() === "id" ? "d MMMM yyyy" : "MMMM d, yyyy");
  return format(d, p, { locale: dateLocale() });
}

export function formatDateShort(date: string | Date): string {
  return formatDate(date, getLocale() === "id" ? "d MMM yyyy" : "MMM d, yyyy");
}

export function formatRelative(date: string | Date): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, locale: dateLocale() });
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return t("Good morning", "Selamat pagi");
  if (hour < 15) return t("Good afternoon", "Selamat siang");
  if (hour < 18) return t("Good afternoon", "Selamat sore");
  return t("Good evening", "Selamat malam");
}
