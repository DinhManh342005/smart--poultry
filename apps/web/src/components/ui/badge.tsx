import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular",
  {
    variants: {
      variant: {
        default: "bg-primary/15 text-primary-text",
        normal: "bg-normal/15 text-normal",
        attention: "bg-attention/15 text-attention",
        critical: "bg-critical/15 text-critical",
        cold: "bg-cold/15 text-cold",
        secondary: "bg-secondary text-muted-foreground",
        outline: "border border-border text-muted-foreground",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
