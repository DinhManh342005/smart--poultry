import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium tabular",
  {
    variants: {
      variant: {
        default: "bg-primary/14 border-primary/25 text-primary-text",
        normal: "bg-normal/14 border-normal/25 text-normal",
        attention: "bg-attention/14 border-attention/25 text-attention",
        warning: "bg-warning/13 border-warning/32 text-warning",
        critical: "bg-critical/18 border-critical/45 text-critical font-semibold",
        cold: "bg-cold/14 border-cold/25 text-cold",
        secondary: "bg-secondary/80 border-border/60 text-muted-foreground",
        outline: "border-border/80 bg-card/40 text-muted-foreground",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
