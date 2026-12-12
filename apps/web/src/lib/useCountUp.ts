import { useEffect, useRef, useState } from "react";

/** "26,1" → 26.1; chuỗi không phải số → null. */
export function parseMetricNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/\./g, "").replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Số lẻ của chuỗi nguồn: "26,0" → 1; "67" → 0. */
export function metricDecimals(raw: string): number {
  const fraction = raw.trim().split(",")[1];
  return fraction ? fraction.length : 0;
}

/** Định dạng số đếm theo đúng số lẻ của giá trị đích: 26,1 / 67 / 5.438. */
export function formatMetricNumber(value: number, decimals = 0): string {
  return value.toLocaleString("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function motionReduced(): boolean {
  return (
    typeof window !== "undefined" &&
    ((typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      document.documentElement.dataset.motion === "reduce")
  );
}

const DURATION = 850;

/**
 * Tiến độ 0..1 chạy một lần khi `active`; tắt chuyển động thì trả thẳng giá trị đích.
 * Trước khi vào khung trả null để nơi dùng hiển thị số thật thay vì 0.
 */
export function useCountUp(target: number | null, active: boolean): number | null {
  const [progress, setProgress] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (!active || target === null || done.current) return;
    if (motionReduced()) {
      done.current = true;
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.min(1, (now - start) / DURATION);
      setProgress(1 - Math.pow(1 - next, 4));
      if (next < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        done.current = true;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target]);

  if (target === null || !active) return null;
  return motionReduced() ? target : progress * target;
}
