import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-mint text-primary",
        success: "border-transparent bg-[#e8f6ef] text-success",
        warning: "border-transparent bg-[#fbf3e4] text-[#9a6b1a]",
        danger: "border-transparent bg-[#fceceb] text-danger",
        outline: "border-border text-muted bg-surface",
        secondary: "border-transparent bg-[#f0f2f0] text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
