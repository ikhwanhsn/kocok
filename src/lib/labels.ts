import { t } from "@/i18n";

/** Display labels for values stored in Indonesian (DB / API enums). */
export function categoryLabel(value: string): string {
  const map: Record<string, string> = {
    Semua: t("All", "Semua"),
    Komunitas: t("Community", "Komunitas"),
    Kampus: t("Campus", "Kampus"),
    Keluarga: t("Family", "Keluarga"),
    Profesional: t("Professional", "Profesional"),
    Kantor: t("Office", "Kantor"),
    Lainnya: t("Other", "Lainnya"),
  };
  return map[value] ?? value;
}

export function frequencyLabel(value: string): string {
  const map: Record<string, string> = {
    mingguan: t("Weekly", "Mingguan"),
    "dua-mingguan": t("Every 2 weeks", "Dua mingguan"),
    bulanan: t("Monthly", "Bulanan"),
  };
  return map[value] ?? value;
}
