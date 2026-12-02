import { ImageResponse } from "next/og";
import { BRAND, brandMarkDataUrl } from "@/lib/brand";

export const alt = "KOCOK — Arisan without blind trust";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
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
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <img
            src={brandMarkDataUrl({ bg: "#FFFFFF", fg: BRAND.green })}
            width={96}
            height={96}
            alt=""
          />
          <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: -2 }}>
            KOCOK
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            Arisan, without blind trust.
          </div>
          <div style={{ fontSize: 32, color: BRAND.mint, opacity: 0.9 }}>
            Transparent community savings circles, settled in USDC on Solana.
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
