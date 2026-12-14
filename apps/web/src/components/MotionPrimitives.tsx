import type { CSSProperties, ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useMotionPreference } from "../lib/motion";
import { formatMetricNumber, useCountUp, useSmoothNumber } from "../lib/useCountUp";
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

/** Số KPI đếm mượt 850ms (cubic ease-out) khi vào khung nhìn ≥40%; tôn trọng sp-motion. */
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

/** Số tự đếm lúc vào khung nhìn và lướt mượt từ giá trị cũ → mới khi dữ liệu thay đổi. */
export function SmoothNumber({
  value,
  decimals = 0,
  suffix,
  active,
  duration = 700,
  reactiveDuration = 420,
  delay = 0,
  className,
}: {
  value: number | null;
  decimals?: number;
  suffix?: string;
  active?: boolean;
  duration?: number;
  reactiveDuration?: number;
  delay?: number;
  className?: string;
}) {
  const [ref, inView] = useInViewOnce<HTMLSpanElement>(0.2);
  const isActive = active ?? inView;
  const smooth = useSmoothNumber(value, {
    active: isActive,
    duration,
    reactiveDuration,
    delay,
  });

  if (value === null || !Number.isFinite(value)) {
    return <span className={cn("tabular", className)}>—</span>;
  }

  const display = formatMetricNumber(smooth ?? value, decimals);
  return (
    <span ref={ref} className={cn("tabular", className)}>
      {suffix ? `${display}${suffix}` : display}
    </span>
  );
}

function osReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    ((typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      document.documentElement.dataset.motion === "reduce")
  );
}

/**
 * Thanh tiến độ GPU-only dùng `clip-path: inset(...)` để giữ đầu bo tròn `999px` sắc nét ở mọi tỷ lệ.
 * - Vào khung nhìn: trượt mượt 0% → target% với stagger tùy chọn + vệt sáng chạm đích 1 lần (`sheen`).
 * - Đổi dữ liệu (vd chuyển ảnh Camera): chuyển tiếp tức thì (interruptible) từ mốc cũ → mốc mới.
 */
export function AnimatedProgressBar({
  percent,
  barClassName,
  trackClassName = "h-1.5 w-full",
  delayMs = 0,
  durationMs = 680,
  reactiveDurationMs = 420,
  sheen = false,
  active,
}: {
  percent: number;
  barClassName: string;
  trackClassName?: string;
  delayMs?: number;
  durationMs?: number;
  reactiveDurationMs?: number;
  sheen?: boolean;
  active?: boolean;
}) {
  const [trackRef, inView] = useInViewOnce<HTMLDivElement>(0.2);
  const barRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const { reduced: userReduced } = useMotionPreference();
  const reduced = userReduced || osReducedMotion();
  const isActive = active ?? inView;
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  const rightInset = (100 - clamped).toFixed(2);
  const targetClip = `inset(0 ${rightInset}% 0 0 round 999px)`;

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    if (reduced) {
      bar.style.transition = "none";
      bar.style.clipPath = targetClip;
      initializedRef.current = true;
      return;
    }

    if (!isActive) {
      if (!initializedRef.current) {
        bar.style.transition = "none";
        bar.style.clipPath = "inset(0 100% 0 0 round 999px)";
      }
      return;
    }

    if (!initializedRef.current) {
      bar.style.transition = "none";
      bar.style.clipPath = "inset(0 100% 0 0 round 999px)";
      let innerRaf = 0;
      const outerRaf = requestAnimationFrame(() => {
        innerRaf = requestAnimationFrame(() => {
          bar.style.transition = `clip-path ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, background-color 260ms ease`;
          bar.style.clipPath = targetClip;
          initializedRef.current = true;
        });
      });
      return () => {
        cancelAnimationFrame(outerRaf);
        cancelAnimationFrame(innerRaf);
      };
    }

    bar.style.transition = `clip-path ${reactiveDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), background-color 260ms ease`;
    bar.style.clipPath = targetClip;
  }, [targetClip, isActive, reduced, durationMs, reactiveDurationMs, delayMs]);

  const sheenDelay = `${delayMs + Math.round(durationMs * 0.55)}ms`;

  return (
    <div
      ref={trackRef}
      className={cn("relative overflow-hidden rounded-full bg-secondary", trackClassName)}
    >
      <div
        ref={barRef}
        style={
          {
            clipPath: reduced ? targetClip : undefined,
            "--sheen-delay": sheenDelay,
          } as CSSProperties
        }
        className={cn(
          "relative h-full w-full rounded-full",
          sheen && isActive && !reduced && "progress-bar-sheen",
          barClassName,
        )}
      />
    </div>
  );
}

/**
 * Thanh nhấn 2px trên đỉnh mỗi mốc timeline: chạy nối tiếp trái → phải (`scaleX`)
 * theo trạng thái `filled` (đã qua mốc / đang đến cữ) và phản hồi mượt khi đổi đàn.
 */
export function TimelineAccentBar({
  filled,
  barClassName,
  delayMs = 0,
  active,
}: {
  filled: boolean;
  barClassName: string;
  delayMs?: number;
  active?: boolean;
}) {
  const barRef = useRef<HTMLSpanElement | null>(null);
  const initializedRef = useRef(false);
  const { reduced: userReduced } = useMotionPreference();
  const reduced = userReduced || osReducedMotion();
  const isActive = active ?? true;

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const targetScale = filled ? "scaleX(1)" : "scaleX(0)";

    if (reduced) {
      bar.style.transition = "none";
      bar.style.transform = targetScale;
      initializedRef.current = true;
      return;
    }

    if (!isActive) {
      if (!initializedRef.current) {
        bar.style.transition = "none";
        bar.style.transform = "scaleX(0)";
      }
      return;
    }

    if (!initializedRef.current) {
      bar.style.transition = "none";
      bar.style.transform = "scaleX(0)";
      let innerRaf = 0;
      const outerRaf = requestAnimationFrame(() => {
        innerRaf = requestAnimationFrame(() => {
          bar.style.transition = `transform 440ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, background-color 260ms ease`;
          bar.style.transform = targetScale;
          initializedRef.current = true;
        });
      });
      return () => {
        cancelAnimationFrame(outerRaf);
        cancelAnimationFrame(innerRaf);
      };
    }

    bar.style.transition = `transform 360ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, background-color 260ms ease`;
    bar.style.transform = targetScale;
  }, [filled, isActive, reduced, delayMs]);

  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-border/80">
      <span
        ref={barRef}
        style={{
          transformOrigin: "left center",
          transform: reduced ? (filled ? "scaleX(1)" : "scaleX(0)") : undefined,
        }}
        className={cn("block h-full w-full", barClassName)}
      />
    </span>
  );
}
