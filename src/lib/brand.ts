/**
 * KOCOK brand mark: a geometric "K" whose upper arm is the drawn lot — the
 * ball that drops out when the arisan tube is shaken ("dikocok").
 */
export const BRAND = {
  green: "#145C43",
  greenDark: "#103E30",
  gold: "#F4C152",
  mint: "#E6F3EC",
  ink: "#17231D",
} as const;

/** Geometry on a 64×64 grid. */
export const MARK = {
  stem: { x: 16, y: 14, width: 10, height: 36, rx: 2 },
  leg: "M26 30.5 33 27.2 48.6 50H37.2L26 34.4z",
  lot: { cx: 40.6, cy: 21, r: 7.6 },
} as const;

/** Full mark as an SVG string (for ImageResponse / data URLs). */
export function brandMarkSvg({
  radius = 15,
  bg = BRAND.green,
  fg = "#FFFFFF",
  accent = BRAND.gold,
}: { radius?: number; bg?: string; fg?: string; accent?: string } = {}) {
  const { stem, leg, lot } = MARK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="${radius}" fill="${bg}"/><rect x="${stem.x}" y="${stem.y}" width="${stem.width}" height="${stem.height}" rx="${stem.rx}" fill="${fg}"/><path d="${leg}" fill="${fg}"/><circle cx="${lot.cx}" cy="${lot.cy}" r="${lot.r}" fill="${accent}"/></svg>`;
}

export function brandMarkDataUrl(opts?: Parameters<typeof brandMarkSvg>[0]) {
  return `data:image/svg+xml;base64,${btoa(brandMarkSvg(opts))}`;
}
