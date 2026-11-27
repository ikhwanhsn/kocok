import { getEnv } from "@/server/env";
import { unavailable } from "@/server/http/errors";

export type BandarHit = {
  title: string;
  url: string;
  description: string;
  source: "search" | "ojk";
};

export type BandarCheckResult = {
  query: string;
  risk: "clear" | "warning" | "unavailable";
  hits: BandarHit[];
  summary: string;
};

function isFirecrawlConfigured(): boolean {
  return Boolean(getEnv().FIRECRAWL_API_KEY);
}

function scoreRisk(hits: BandarHit[]): BandarCheckResult["risk"] {
  if (hits.length === 0) return "clear";
  const text = hits
    .map((h) => `${h.title} ${h.description}`.toLowerCase())
    .join(" ");
  const keywords = [
    "penipuan",
    "scam",
    "ilegal",
    "waspada",
    "peringatan",
    "ojk",
    "bodong",
    "fraud",
    "investasi ilegal",
  ];
  if (keywords.some((k) => text.includes(k))) return "warning";
  return hits.length >= 2 ? "warning" : "clear";
}

/**
 * Optional "Cek Bandar" — search news / OJK warning pages via Firecrawl.
 * Server-only; FIRECRAWL_API_KEY never reaches the client.
 */
export async function checkBandar(query: string): Promise<BandarCheckResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      query: trimmed,
      risk: "clear",
      hits: [],
      summary: "Nama kosong — tidak ada yang dicek.",
    };
  }

  if (!isFirecrawlConfigured()) {
    throw unavailable(
      "Firecrawl belum dikonfigurasi (FIRECRAWL_API_KEY). Fitur Cek Bandar opsional."
    );
  }

  const apiKey = getEnv().FIRECRAWL_API_KEY!;
  const searches = [
    {
      q: `"${trimmed}" arisan OR penipuan OR bodong OR "investasi ilegal"`,
      source: "search" as const,
    },
    {
      q: `"${trimmed}" site:ojk.go.id peringatan OR waspada`,
      source: "ojk" as const,
    },
  ];

  const hits: BandarHit[] = [];

  for (const s of searches) {
    const res = await fetch("https://api.firecrawl.dev/v2/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: s.q,
        limit: 5,
        country: "ID",
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw unavailable(
        `Firecrawl search gagal (${res.status}): ${text.slice(0, 180)}`
      );
    }

    const json = (await res.json()) as {
      success?: boolean;
      data?:
        | { web?: { title?: string; url?: string; description?: string }[] }
        | { title?: string; url?: string; description?: string }[];
    };

    const rows = Array.isArray(json.data)
      ? json.data
      : json.data?.web ?? [];

    for (const row of rows) {
      if (!row.url) continue;
      hits.push({
        title: row.title ?? row.url,
        url: row.url,
        description: row.description ?? "",
        source: s.source,
      });
    }
  }

  const deduped = hits.filter(
    (h, i, arr) => arr.findIndex((x) => x.url === h.url) === i
  );
  const risk = scoreRisk(deduped);

  return {
    query: trimmed,
    risk,
    hits: deduped.slice(0, 8),
    summary:
      risk === "warning"
        ? `Ditemukan ${deduped.length} indikasi pemberitaan/peringatan terkait “${trimmed}”. Verifikasi manual sebelum bergabung.`
        : `Tidak ada sinyal peringatan kuat untuk “${trimmed}” dari pencarian singkat.`,
  };
}
