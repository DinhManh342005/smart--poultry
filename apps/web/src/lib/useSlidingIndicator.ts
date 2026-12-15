import { useEffect, useRef } from "react";
import { useMotionPreference } from "./motion";

const SLIDE_TRANSITION =
  "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";

function osReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function positionIndicator(
  container: HTMLElement,
  indicator: HTMLElement,
  animate: boolean,
  userReduced: boolean,
): void {
  const target = container.querySelector<HTMLElement>(
    '[data-active="true"], [aria-current="page"]',
  );
  if (!target) {
    indicator.style.opacity = "0";
    return;
  }

  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (targetRect.width === 0 || targetRect.height === 0) {
    indicator.style.opacity = "0";
    return;
  }

  const x = targetRect.left - containerRect.left + container.scrollLeft;
  const y = targetRect.top - containerRect.top + container.scrollTop;
  const reduced = userReduced || osReducedMotion();

  indicator.style.transition = animate && !reduced ? SLIDE_TRANSITION : "none";
  indicator.style.width = `${targetRect.width.toFixed(2)}px`;
  indicator.style.height = `${targetRect.height.toFixed(2)}px`;
  indicator.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  indicator.style.opacity = "1";

  if (!animate) {
    void indicator.offsetWidth;
  }
}

/**
 * Đo phần tử `[data-active="true"]` hoặc `[aria-current="page"]` bên trong `containerRef`
 * và trượt khối màu `indicatorRef` tới đúng toạ độ/kích thước bằng CSS transform (0 React re-render).
 */
export function useSlidingIndicator<T extends HTMLElement = HTMLDivElement>(activeKey: string) {
  const containerRef = useRef<T | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const initializedRef = useRef(false);
  const { reduced: userReduced } = useMotionPreference();

  useEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator) return;

    positionIndicator(container, indicator, initializedRef.current, userReduced);
    initializedRef.current = true;
  }, [activeKey, userReduced]);

  useEffect(() => {
    const container = containerRef.current;
    const indicator = indicatorRef.current;
    if (!container || !indicator || typeof ResizeObserver === "undefined") return;

    let lastW = Math.round(container.getBoundingClientRect().width);
    let lastH = Math.round(container.getBoundingClientRect().height);

    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) return;
      const w = Math.round(box.width);
      const h = Math.round(box.height);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      positionIndicator(container, indicator, false, userReduced);
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [userReduced]);

  return [containerRef, indicatorRef] as const;
}
