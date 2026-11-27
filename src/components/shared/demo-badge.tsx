import { cn } from "@/lib/utils";

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-warning/30 bg-[#fbf3e4] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#9a6b1a]",
        className
      )}
    >
      Demo
    </span>
  );
}
