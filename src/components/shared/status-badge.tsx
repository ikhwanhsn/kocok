import { Badge } from "@/components/ui/badge";
import { t } from "@/i18n";

const getStatusMap = () => ({
  active: { label: t("Active", "Aktif"), variant: "success" as const },
  completed: { label: t("Completed", "Selesai"), variant: "secondary" as const },
  pending: { label: t("Pending", "Menunggu"), variant: "warning" as const },
  draft: { label: t("Draft", "Draf"), variant: "outline" as const },
  paid: { label: t("Paid", "Lunas"), variant: "success" as const },
  overdue: { label: t("Overdue", "Terlambat"), variant: "danger" as const },
  exempt: { label: t("Exempt", "Dikecualikan"), variant: "outline" as const },
  verified: { label: t("Verified", "Terverifikasi"), variant: "success" as const },
});
type StatusKey = keyof ReturnType<typeof getStatusMap>;

export function StatusBadge({
  status,
}: {
  status: StatusKey | string;
}) {
  const config = getStatusMap()[status as StatusKey] ?? {
    label: status,
    variant: "outline" as const,
  };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
