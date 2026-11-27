"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiClientError } from "@/lib/api-client";

type BandarResult = {
  query: string;
  risk: "clear" | "warning" | "unavailable";
  hits: { title: string; url: string; description: string }[];
  summary: string;
};

export function CekBandarBadge({ query }: { query: string }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BandarResult | null>(null);

  async function runCheck() {
    setLoading(true);
    try {
      const data = await apiFetch<BandarResult>("/api/cek-bandar", {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      setResult(data);
      if (data.risk === "warning") {
        toast.warning(data.summary);
      } else {
        toast.success(data.summary);
      }
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Cek Bandar gagal (Firecrawl opsional)."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => void runCheck()}
        disabled={loading || !query}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5" />
        )}
        Cek Bandar
      </Button>
      {result?.risk === "warning" && (
        <Badge variant="danger" className="gap-1">
          <AlertTriangle className="h-3 w-3" />
          Peringatan berita/OJK
        </Badge>
      )}
      {result?.risk === "clear" && (
        <Badge variant="secondary" className="gap-1">
          <ShieldCheck className="h-3 w-3" />
          Tidak ada sinyal kuat
        </Badge>
      )}
    </div>
  );
}
