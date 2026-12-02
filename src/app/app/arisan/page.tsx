"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Grid3X3,
  Layers,
  List,
  Plus,
  Search,
} from "lucide-react";
import { ArisanCard } from "@/components/arisan/arisan-card";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { arisanService } from "@/services";
import { cn } from "@/lib/utils";
import type { ArisanGroup } from "@/types/arisan";
import { t } from "@/i18n";

type StatusFilter = "all" | "active" | "completed" | "pending";

const getStatusTabs = (): { value: StatusFilter; label: string }[] => [
  { value: "all", label: t("All", "Semua") },
  { value: "active", label: t("Active", "Aktif") },
  { value: "completed", label: t("Completed", "Selesai") },
  { value: "pending", label: t("Pending", "Menunggu") },
];

export default function MyArisanPage() {
  const [items, setItems] = useState<ArisanGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [layout, setLayout] = useState<"grid" | "list">("grid");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const data = await arisanService.listMyArisan();
        if (!cancelled) setItems(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.organizerName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [items, search, statusFilter]);

  const counts = useMemo(() => {
    const c = { all: items.length, active: 0, completed: 0, pending: 0 };
    for (const item of items) {
      if (item.status === "active") c.active += 1;
      else if (item.status === "completed") c.completed += 1;
      else if (item.status === "pending") c.pending += 1;
    }
    return c;
  }, [items]);

  return (
    <PageShell
      title={t("My groups", "Arisan Saya")}
      description={t("Manage the arisan groups you join or organize.", "Kelola grup arisan yang kamu ikuti atau selenggarakan.")}
      actions={
        <Button asChild>
          <Link href="/app/arisan/create">
            <Plus />
            {t("Create group", "Buat Arisan")}
          </Link>
        </Button>
      }
    >
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Search by name, category, or organizer…", "Cari nama, kategori, atau penyelenggara...")}
              className="pl-10"
              aria-label={t("Search groups", "Cari arisan")}
            />
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-border bg-surface p-1">
            <Button
              type="button"
              variant={layout === "grid" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setLayout("grid")}
              aria-pressed={layout === "grid"}
              aria-label={t("Grid view", "Tampilan grid")}
            >
              <Grid3X3 />
            </Button>
            <Button
              type="button"
              variant={layout === "list" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setLayout("list")}
              aria-pressed={layout === "list"}
              aria-label={t("List view", "Tampilan daftar")}
            >
              <List />
            </Button>
          </div>
        </div>

        <Tabs
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
            {getStatusTabs().map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="data-[state=active]:bg-mint data-[state=active]:text-primary"
              >
                {tab.label}
                <span className="ml-1.5 rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-bold text-muted tabular-nums">
                  {counts[tab.value]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-48 animate-pulse rounded-xl border border-border bg-[#f3f5f3]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-[#F8F8F4] px-6 py-16 text-center">
            <div className="mb-4 rounded-xl bg-mint p-3 text-primary">
              <Layers className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold">
              {items.length === 0
                ? t("No groups yet", "Belum ada arisan")
                : t("No results", "Tidak ada hasil")}
            </h2>
            <p className="mt-2 max-w-sm text-sm text-muted">
              {items.length === 0
                ? t("Create your first arisan group and invite members to start collecting contributions transparently.", "Buat grup arisan pertama dan undang anggota untuk mulai mengumpulkan iuran secara transparan.")
                : t("Try a different search term or status filter.", "Coba ubah kata kunci pencarian atau filter status.")}
            </p>
            {items.length === 0 && (
              <Button asChild className="mt-6">
                <Link href="/app/arisan/create">
                  <Plus />
                  {t("Create group", "Buat Arisan")}
                </Link>
              </Button>
            )}
          </div>
        ) : (
          <div
            className={cn(
              layout === "grid"
                ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                : "flex flex-col gap-3"
            )}
          >
            {filtered.map((arisan) => (
              <ArisanCard
                key={arisan.id}
                arisan={arisan}
                layout={layout}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}