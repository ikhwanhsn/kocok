import Link from "next/link";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/shared/logo-mark";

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
      className={cn("inline-flex items-center gap-2", className)}
      aria-label="KOCOK"
    >
      <LogoMark inverted={dark} />
      <span
        className={cn(
          "text-[1.3rem] font-extrabold leading-none tracking-[-0.045em]",
          dark ? "text-white" : "text-foreground"
        )}
      >
        KOCOK
      </span>
    </Link>
  );
}
