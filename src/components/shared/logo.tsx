import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  href = "/",
  dark = false,
}: {
  className?: string;
  href?: string;
  dark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="KOCOK beranda"
    >
      <span
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold tracking-tight text-white",
          dark ? "bg-white/15" : "bg-primary"
        )}
      >
        K
      </span>
      <span
        className={cn(
          "text-lg font-bold tracking-tight",
          dark ? "text-white" : "text-foreground"
        )}
      >
        KOCOK
      </span>
    </Link>
  );
}
