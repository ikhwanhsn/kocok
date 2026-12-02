import { BRAND, MARK } from "@/lib/brand";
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
      className={cn("h-8 w-8 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <rect width="64" height="64" rx="15" fill={bg} />
      <rect {...MARK.stem} fill={fg} />
      <path d={MARK.leg} fill={fg} />
      <circle {...MARK.lot} fill={BRAND.gold} />
    </svg>
  );
}
