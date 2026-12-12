import type { ReactNode } from "react";
import { formatMetricNumber, useCountUp } from "../lib/useCountUp";
import { useInViewOnce } from "../lib/useInViewOnce";
import { useReveal } from "../lib/useReveal";
import { cn } from "../lib/utils";

/** Bọc khối hiện dần theo con lăn; tắt tự động khi giảm chuyển động. */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cn("reveal-block", className)}>
      {children}
    </div>
  );
}

/** Số KPI đếm mượt 450ms (cubic ease-out) khi vào khung nhìn ≥40%; tôn trọng sp-motion. */
export function CountUpValue({
  value,
  decimals = 0,
  unit,
  className,
}: {
  value: number | null;
  decimals?: number;
  unit?: string;
  className?: string;
}) {
  const [ref, inView] = useInViewOnce<HTMLSpanElement>(0.4);
  const counted = useCountUp(value, inView);

  if (value === null || !Number.isFinite(value)) {
    return <span className={cn("tabular", className)}>—</span>;
  }

  const display =
    counted === null ? formatMetricNumber(value, decimals) : formatMetricNumber(counted, decimals);

  return (
    <span ref={ref} className={cn("tabular", className)}>
      {unit ? `${display} ${unit}` : display}
    </span>
  );
}
