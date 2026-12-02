/**
 * KOCOK brand mark: a ring of members (arisan circle) with one gold dot for
 * the drawn winner, around a geometric "K".
 */
export const BRAND = {
  green: "#145C43",
  greenDark: "#103E30",
  gold: "#F4C152",
  mint: "#E6F3EC",
  ink: "#17231D",
} as const;

const RING = [
  [32, 10.5],
  [53.5, 32],
  [47.2, 47.2],
  [32, 53.5],
  [16.8, 47.2],
  [10.5, 32],
  [16.8, 16.8],
] as const;

export const WINNER_DOT = { cx: 47.2, cy: 16.8, r: 4.6 } as const;
export const K_PATH = "M25.5 21.5v21M38.5 21.5 28 32l11 10.5";

/** Full mark as an SVG string (for ImageResponse / data URLs). */
export function brandMarkSvg({
  radius = 16,
  bg = BRAND.green,
  fg = "#FFFFFF",
}: { radius?: number; bg?: string; fg?: string } = {}) {
  const dots = RING.map(
    ([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.2"/>`
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="${radius}" fill="${bg}"/><g fill="${fg}" fill-opacity="0.42">${dots}</g><circle cx="${WINNER_DOT.cx}" cy="${WINNER_DOT.cy}" r="${WINNER_DOT.r}" fill="${BRAND.gold}"/><path d="${K_PATH}" stroke="${fg}" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

export function brandMarkDataUrl(opts?: Parameters<typeof brandMarkSvg>[0]) {
  return `data:image/svg+xml;base64,${btoa(brandMarkSvg(opts))}`;
}

export const RING_DOTS = RING;
