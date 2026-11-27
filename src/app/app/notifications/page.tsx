"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiFetch } from "@/lib/api-client";
import { formatRelative } from "@/lib/formatters/date";
import type { AppNotification } from "@/types/notification";

export default function NotificationsPage() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<AppNotification[]>("/api/notifications")
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<AppNotification[]>("/api/notifications");
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const markAll = async () => {
    await apiFetch("/api/notifications/read-all", { method: "POST" });
    toast.success("Semua notifikasi ditandai dibaca");
    await reload();
  };

  const markOne = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  return (
    <PageShell
      title="Notifikasi"
      description="Pengingat iuran, undian, dan pembaruan grup."
      actions={
        <Button variant="outline" onClick={() => void markAll()}>
          <CheckCheck />
          Tandai semua dibaca
        </Button>
      }
    >
      <div className="space-y-3 animate-fade-in">
        {loading ? (
          <p className="text-sm text-muted">Memuat...</p>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
              <Bell className="h-8 w-8 text-muted" aria-hidden />
              <p className="text-sm text-muted">Belum ada notifikasi.</p>
            </CardContent>
          </Card>
        ) : (
          items.map((n) => (
            <Card
              key={n.id}
              className={n.read ? "opacity-70" : "border-primary/20"}
            >
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{n.title}</p>
                    {n.hasVoice ? (
                      <Volume2 className="h-4 w-4 text-muted" aria-hidden />
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-muted">{n.message}</p>
                  <p className="mt-2 text-xs text-muted">
                    {formatRelative(n.date)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!n.read ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void markOne(n.id)}
                    >
                      Tandai dibaca
                    </Button>
                  ) : null}
                  {n.arisanId ? (
                    <Button size="sm" asChild>
                      <Link href={`/app/arisan/${n.arisanId}`}>
                        {n.actionLabel ?? "Lihat"}
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </PageShell>
  );
}
