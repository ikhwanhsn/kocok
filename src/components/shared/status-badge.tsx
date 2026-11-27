import { Badge } from "@/components/ui/badge";

const statusMap = {
  active: { label: "Aktif", variant: "success" as const },
  completed: { label: "Selesai", variant: "secondary" as const },
  pending: { label: "Menunggu", variant: "warning" as const },
  draft: { label: "Draf", variant: "outline" as const },
  paid: { label: "Lunas", variant: "success" as const },
  overdue: { label: "Terlambat", variant: "danger" as const },
  exempt: { label: "Dikecualikan", variant: "outline" as const },
  verified: { label: "Terverifikasi", variant: "success" as const },
};

export function StatusBadge({
  status,
}: {
  status: keyof typeof statusMap | string;
}) {
  const config = statusMap[status as keyof typeof statusMap] ?? {
    label: status,
    variant: "outline" as const,
  };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
