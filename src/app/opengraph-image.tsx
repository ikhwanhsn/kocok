import { ImageResponse } from "next/og";
import { BRAND, brandMarkDataUrl } from "@/lib/brand";

export const alt = "KOCOK — Arisan without blind trust";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const HEADLINE = "Arisan, without blind trust.";
const TAGLINE = "Transparent community savings circles, settled in USDC on Solana.";

/** Plus Jakarta Sans (the site font) subset to the glyphs used here. */
async function loadFont(weight: number, text: string) {
  "use cache";
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@${weight}&text=${encodeURIComponent(text)}`
    ).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    return await fetch(url).then((r) => r.arrayBuffer());
  } catch {
    return null;
  }
}

export default async function OpengraphImage() {
  const [bold, medium] = await Promise.all([
    loadFont(800, `KOCOK${HEADLINE}`),
    loadFont(500, TAGLINE),
  ]);
  const fonts = [
    bold && { name: "Jakarta", data: bold, weight: 800 as const, style: "normal" as const },
    medium && { name: "Jakarta", data: medium, weight: 500 as const, style: "normal" as const },
  ].filter((f) => !!f);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: BRAND.green,
          color: "#FFFFFF",
          fontFamily: "Jakarta",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <img
            src={brandMarkDataUrl({ bg: "#FFFFFF", fg: BRAND.green })}
            width={96}
            height={96}
            alt=""
          />
          <div style={{ fontSize: 60, fontWeight: 800, letterSpacing: -2.6 }}>
            KOCOK
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            {HEADLINE}
          </div>
          <div style={{ fontSize: 32, fontWeight: 500, color: BRAND.mint, opacity: 0.85 }}>
            {TAGLINE}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts }
  );
}
