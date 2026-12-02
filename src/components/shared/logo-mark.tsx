import { BRAND, K_PATH, RING_DOTS, WINNER_DOT } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** KOCOK brand mark. `inverted` renders a white tile for dark backgrounds. */
export function LogoMark({
  className,
  inverted = false,
  title,
}: {
  className?: string;
  inverted?: boolean;
  title?: string;
}) {
  const bg = inverted ? "#FFFFFF" : BRAND.green;
  const fg = inverted ? BRAND.green : "#FFFFFF";
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-9 w-9 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <rect width="64" height="64" rx="16" fill={bg} />
      <g fill={fg} fillOpacity={0.42}>
        {RING_DOTS.map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3.2} />
        ))}
      </g>
      <circle {...WINNER_DOT} fill={BRAND.gold} />
      <path
        d={K_PATH}
        stroke={fg}
        strokeWidth={5.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
