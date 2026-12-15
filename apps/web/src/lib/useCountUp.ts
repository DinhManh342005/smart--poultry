import { useEffect, useRef, useState } from "react";
import { useMotionPreference } from "./motion";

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

function osReducedMotion(): boolean {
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
 * Khi người dùng bật lại chuyển động sau khi trang đã mount ở chế độ giảm chuyển động,
 * tự chạy mượt một nhịp 0 → target thay vì kẹt ở 0.
 */
export function useCountUp(target: number | null, active: boolean): number | null {
  const { reduced: userReduced } = useMotionPreference();
  const reduced = userReduced || osReducedMotion();
  const [progress, setProgress] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!active || target === null || reduced || completedRef.current) return;

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const next = Math.min(1, (now - start) / DURATION);
      setProgress(1 - Math.pow(1 - next, 4));
      if (next < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        completedRef.current = true;
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, target, reduced]);

  if (target === null || !active) return null;
  return reduced ? target : progress * target;
}

/**
 * Số chuyển tiếp mượt:
 * - Lần đầu vào khung nhìn: đếm 0 → target theo `duration` & `delay` (đồng bộ với thanh tiến độ).
 * - Khi `target` thay đổi sau đó (vd đổi ảnh camera): lướt mượt từ giá trị cũ → giá trị mới.
 * - Khi bật Giảm chuyển động: trả thẳng `target`, không kẹt ở 0.
 */
export function useSmoothNumber(
  target: number | null,
  options: { active?: boolean; duration?: number; reactiveDuration?: number; delay?: number } = {},
): number | null {
  const { active = true, duration = 700, reactiveDuration = 420, delay = 0 } = options;
  const { reduced: userReduced } = useMotionPreference();
  const reduced = userReduced || osReducedMotion();
  const [display, setDisplay] = useState<number | null>(() => (reduced ? target : null));
  const currentRef = useRef<number>(0);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (target === null || !Number.isFinite(target) || !active) return;

    if (reduced) {
      currentRef.current = target;
      initializedRef.current = true;
      return;
    }

    const from = initializedRef.current ? currentRef.current : 0;
    const runDuration = initializedRef.current ? reactiveDuration : duration;
    const runDelay = initializedRef.current ? 0 : delay;
    initializedRef.current = true;

    if (Math.abs(target - from) < 0.0001) {
      currentRef.current = target;
      const frame = requestAnimationFrame(() => setDisplay(target));
      return () => cancelAnimationFrame(frame);
    }

    let rafId = 0;
    let startTime: number | null = null;
    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime - runDelay;
      if (elapsed < 0) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, elapsed / runDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, active, reduced, duration, reactiveDuration, delay]);

  if (target === null || !Number.isFinite(target)) return null;
  if (reduced || !active) return target;
  return display ?? 0;
}
