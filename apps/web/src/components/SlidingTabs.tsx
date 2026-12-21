import type { LucideIcon } from "lucide-react";
import { useSlidingIndicator } from "../lib/useSlidingIndicator";
import { cn } from "../lib/utils";

export interface SlidingTabItem<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  disabled?: boolean;
}

export function SlidingTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  role = "tablist",
  shape = "pill",
  framed = false,
  size = "md",
  className,
}: {
  items: ReadonlyArray<SlidingTabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  role?: "tablist" | "group";
  shape?: "pill" | "rounded";
  framed?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const [containerRef, indicatorRef] = useSlidingIndicator<HTMLDivElement>(value);
  const radius = shape === "pill" ? "rounded-full" : "rounded-xl";
  const padding = size === "sm" ? "px-2.5 py-1" : "px-3 py-1.5";

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      className={cn(
        "relative flex flex-wrap items-center gap-1.5",
        framed && cn("gap-1 border border-border/80 bg-secondary/45 p-0.5 backdrop-blur-md", radius),
        className,
      )}
    >
      <span
        ref={indicatorRef}
        aria-hidden
        style={{ opacity: 0 }}
        className={cn(
          "pointer-events-none absolute left-0 top-0 z-0 bg-primary/15",
          !framed && "border border-primary/50",
          radius,
        )}
      />
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            disabled={item.disabled}
            data-active={active ? "true" : undefined}
            role={role === "tablist" ? "tab" : undefined}
            aria-selected={role === "tablist" ? active : undefined}
            aria-pressed={role === "group" ? active : undefined}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative z-10 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-40",
              padding,
              radius,
              !framed && "border",
              active
                ? cn("text-primary-text", !framed && "border-transparent")
                : cn(
                    "text-muted-foreground hover:text-foreground",
                    !framed
                      ? "border-border bg-card/60 hover:border-foreground/30 hover:bg-secondary/60"
                      : "hover:bg-secondary/60",
                  ),
            )}
          >
            {Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
