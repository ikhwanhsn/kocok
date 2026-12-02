"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Compass,
  Loader2,
  MapPin,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatUsdc } from "@/lib/formatters/usdc";
import { arisanService } from "@/services";
import type { ExploreArisan } from "@/types/arisan";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";
import { categoryLabel, frequencyLabel } from "@/lib/labels";

const CATEGORIES = [
  "Semua",
  "Komunitas",
  "Kampus",
  "Keluarga",
  "Profesional",
] as const;

const LOCATIONS = [
  "Semua",
  "Semarang",
  "Banyumanik",
  "Pedurungan",
] as const;


export default function ExplorePage() {
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [category, setCategory] = useState<string>("Semua");
  const [location, setLocation] = useState<string>("Semua");
  const [items, setItems] = useState<ExploreArisan[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await arisanService.explore({
          search: searchDebounced || undefined,
          category: category !== "Semua" ? category : undefined,
          location: location !== "Semua" ? location : undefined,
        });
        if (!cancelled) setItems(data);
      } catch {
        if (!cancelled) toast.error(t("Couldn't load groups.", "Gagal memuat daftar arisan."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [searchDebounced, category, location]);

  const handleJoin = async (id: string, name: string) => {
    if (pendingIds.has(id)) return;
    setJoiningId(id);
    try {
      const result = await arisanService.requestJoin(id);
      if (result.success) {
        setPendingIds((prev) => new Set(prev).add(id));
        toast.success(t("Joined on-chain", "Berhasil bergabung on-chain"), {
          description: name,
          action: result.explorerUrl
            ? {
                label: "Explorer",
                onClick: () => window.open(result.explorerUrl, "_blank"),
              }
            : undefined,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Couldn't join.", "Gagal bergabung.")
      );
    } finally {
      setJoiningId(null);
    }
  };

  const activeFilters = useMemo(() => {
    const chips: string[] = [];
    if (searchDebounced) chips.push(`"${searchDebounced}"`);
    if (category !== "Semua") chips.push(categoryLabel(category));
    if (location !== "Semua") chips.push(location);
    return chips;
  }, [searchDebounced, category, location]);

  return (
    <PageShell
      title={t("Explore groups", "Jelajahi Arisan")}
      description={t("Find open arisan communities near you and join on-chain.", "Temukan komunitas arisan terbuka di sekitar Anda dan ajukan permintaan bergabung.")}
    >
      <div className="space-y-6 animate-fade-in">

        <ExploreFilters
          search={search}
          onSearchChange={setSearch}
          category={category}
          onCategoryChange={setCategory}
          location={location}
          onLocationChange={setLocation}
        />

        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">{t("Active filters:", "Filter aktif:")}</span>
            {activeFilters.map((chip) => (
              <Badge
                key={chip}
                variant="secondary"
                className="bg-mint text-primary"
              >
                {chip}
              </Badge>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setSearch("");
                setCategory("Semua");
                setLocation("Semua");
              }}
            >
              Reset
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <EmptyExplore hasFilters={activeFilters.length > 0} />
        ) : (
          <p className="text-sm text-muted">
            {t("Showing", "Menampilkan")}{" "}
            <span className="font-semibold text-foreground">{items.length}</span>{" "}
            {t("groups", "grup arisan")}
          </p>
        )}

        {!loading && items.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((group) => (
              <ExploreGroupCard
                key={group.id}
                group={group}
                joining={joiningId === group.id}
                pending={pendingIds.has(group.id)}
                onJoin={() => void handleJoin(group.id, group.name)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}


function ExploreFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  location,
  onLocationChange,
}: {
  search: string;
  onSearchChange: (v: string) => void;
  category: string;
  onCategoryChange: (v: string) => void;
  location: string;
  onLocationChange: (v: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("Search by name, description, or location…", "Cari nama, deskripsi, atau lokasi...")}
          className="pl-10"
          aria-label={t("Search groups", "Cari arisan")}
        />
      </div>

      <CategoryFilterTabs category={category} onCategoryChange={onCategoryChange} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm font-medium text-muted">
          <MapPin className="h-4 w-4 text-primary" />
          {t("Location", "Lokasi")}
        </label>
        <Select value={location} onValueChange={onLocationChange}>
          <SelectTrigger className="w-full sm:max-w-xs" aria-label={t("Filter by location", "Filter lokasi")}>
            <SelectValue placeholder={t("Choose location", "Pilih lokasi")} />
          </SelectTrigger>
          <SelectContent>
            {LOCATIONS.map((loc) => (
              <SelectItem key={loc} value={loc}>
                {loc === "Semua" ? t("All locations", "Semua lokasi") : loc}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function CategoryFilterTabs({
  category,
  onCategoryChange,
}: {
  category: string;
  onCategoryChange: (v: string) => void;
}) {
  return (
    <Tabs value={category} onValueChange={onCategoryChange}>
      <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
        {CATEGORIES.map((cat) => (
          <TabsTrigger
            key={cat}
            value={cat}
            className="data-[state=active]:bg-mint data-[state=active]:text-primary"
          >
            {categoryLabel(cat)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

function ExploreGroupCard({
  group,
  joining,
  pending,
  onJoin,
}: {
  group: ExploreArisan;
  joining: boolean;
  pending: boolean;
  onJoin: () => void;
}) {
  const full = group.spotsLeft <= 0;

  return (
    <Card className="flex flex-col transition hover:border-primary/25 hover:shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <Avatar className="h-11 w-11">
            <AvatarFallback className="text-xs">{group.avatar}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base leading-snug">{group.name}</CardTitle>
              <Badge variant="outline" className="text-[10px] font-medium">
                {categoryLabel(group.category)}
              </Badge>
            </div>
            <CardDescription className="mt-1 line-clamp-2">
              {group.description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-3 pb-3 text-sm">
        <OrganizerRow name={group.organizerName} verified={group.organizerVerified} />
        <div className="grid grid-cols-2 gap-3">
          <StatPill
            icon={Users}
            label={t("Members", "Anggota")}
            value={`${group.memberCount}/${group.maxMembers}`}
          />
          <StatPill
            icon={UserPlus}
            label={t("Contribution", "Kontribusi")}
            value={formatUsdc(group.contributionAmount)}
            sub={frequencyLabel(group.frequency)}
          />
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
          {group.location}
        </p>
        <p
          className={cn(
            "text-xs font-medium",
            full ? "text-muted" : "text-success"
          )}
        >
          {full
            ? t("Full — not accepting new members", "Kuota penuh — tidak menerima anggota baru")
            : t(`${group.spotsLeft} spots left`, `Tersisa ${group.spotsLeft} slot`)}
        </p>
      </CardContent>
      <CardFooter className="border-t border-border pt-4">
        <Button
          className="w-full"
          disabled={full || pending || joining}
          onClick={onJoin}
        >
          {joining ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("Joining…", "Mengirim...")}
            </>
          ) : pending ? (
            t("Joined", "Sudah bergabung")
          ) : full ? (
            t("Group full", "Kuota penuh")
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              {t("Join group", "Gabung grup")}
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}

function OrganizerRow({
  name,
  verified,
}: {
  name: string;
  verified: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F8F8F4] px-3 py-2">
      <span className="text-muted">{t("Organizer", "Penyelenggara")}</span>
      <span className="flex items-center gap-1.5 font-medium">
        {name}
        {verified ? (
          <Badge
            variant="secondary"
            className="gap-0.5 bg-[#e8f6ef] text-success hover:bg-[#e8f6ef]"
          >
            <BadgeCheck className="h-3 w-3" aria-hidden />
            {t("Verified", "Terverifikasi")}
          </Badge>
        ) : (
          <Badge variant="outline" className="text-muted">
            {t("Not verified", "Belum diverifikasi")}
          </Badge>
        )}
      </span>
    </div>
  );
}

function StatPill({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2">
      <p className="flex items-center gap-1 text-[11px] text-muted">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className="mt-0.5 font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-[10px] text-muted">{sub}</p>}
    </div>
  );
}

function EmptyExplore({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#F8F8F4] px-6 py-16 text-center">
      <div className="mb-4 rounded-xl bg-mint p-3 text-primary">
        <Compass className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold">{t("No results", "Tidak ada hasil")}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted">
        {hasFilters
          ? t("Try a different keyword, category, or location to find other communities.", "Coba ubah kata kunci, kategori, atau filter lokasi untuk menemukan komunitas lain.")
          : t("No public arisan groups to explore yet.", "Belum ada grup arisan publik yang tersedia untuk dijelajahi.")}
      </p>
    </div>
  );
}