import Link from "next/link";
import { CalendarClock, Users } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { formatUsdc } from "@/lib/formatters/usdc";
import { formatDateShort } from "@/lib/formatters/date";
import { cn } from "@/lib/utils";
import type { ArisanGroup } from "@/types/arisan";
import { t } from "@/i18n";

const getFrequencyLabel = (): Record<ArisanGroup["frequency"], string> => ({
  mingguan: t("week", "minggu"),
  "dua-mingguan": t("2 weeks", "2 minggu"),
  bulanan: t("month", "bulan"),
});

export function ArisanCard({
  arisan,
  layout = "grid",
  className,
}: {
  arisan: ArisanGroup;
  layout?: "list" | "grid";
  className?: string;
}) {
  const paymentProgress =
    arisan.memberCount > 0
      ? (arisan.paidMembersThisPeriod / arisan.memberCount) * 100
      : 0;
  const periodProgress =
    arisan.totalPeriods > 0
      ? (arisan.currentPeriod / arisan.totalPeriods) * 100
      : 0;

  const isList = layout === "list";

  return (
    <Link href={`/app/arisan/${arisan.id}`} className={cn("group block", className)}>
      <Card
        className={cn(
          "h-full border-border transition hover:border-primary/35 hover:shadow-sm",
          isList && "overflow-hidden"
        )}
      >
        <CardContent
          className={cn(
            "p-4 sm:p-5",
            isList && "flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6"
          )}
        >
          <div
            className={cn(
              "flex items-start gap-3",
              isList && "min-w-0 flex-1 sm:items-center"
            )}
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-mint text-xs font-bold text-primary">
              {arisan.avatar}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-semibold group-hover:text-primary">
                  {arisan.name}
                </h3>
                <StatusBadge status={arisan.status} />
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {arisan.memberCount}/{arisan.maxMembers} {t("members", "anggota")}
                </span>
                <span>
                  {formatUsdc(arisan.contributionAmount)}/
                  {getFrequencyLabel()[arisan.frequency]}
                </span>
              </p>
              <p className="mt-1 truncate text-xs text-muted">
                {t("Organizer", "Penyelenggara")}: {arisan.organizerName}
              </p>
            </div>
          </div>

          <div
            className={cn(
              "space-y-3",
              isList ? "w-full shrink-0 sm:w-72" : "mt-4"
            )}
          >
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-[#F8F8F4] px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <CalendarClock className="h-3.5 w-3.5 text-primary" />
                {t("Next draw", "Undian berikutnya")}
              </span>
              <span className="text-xs font-semibold">
                {formatDateShort(arisan.nextDrawDate)}
              </span>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs text-muted">
                <span>{t(`Round ${arisan.currentPeriod || 1} payments`, `Pembayaran periode ${arisan.currentPeriod || 1}`)}</span>
                <span>
                  {arisan.paidMembersThisPeriod}/{arisan.memberCount}
                </span>
              </div>
              <Progress value={paymentProgress} className="h-2" />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs text-muted">
                <span>{t("Group progress", "Progres arisan")}</span>
                <span>
                  {arisan.currentPeriod}/{arisan.totalPeriods} {t("rounds", "periode")}
                </span>
              </div>
              <Progress value={periodProgress} className="h-1.5 opacity-80" />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}