import { useCallback, useEffect, useState } from "react";

function motionReduced(): boolean {
  return (
    typeof window !== "undefined" &&
    ((typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      document.documentElement.dataset.motion === "reduce")
  );
}

/**
 * Bật một lần khi khối chiếm ≥ threshold chiều cao viewport (hoặc khi tắt chuyển động).
 * Dùng ref callback (không phải useRef) để vẫn gắn observer khi node mount muộn
 * — ví dụ khối chart chỉ render sau khi dữ liệu đủ điểm.
 */
export function useInViewOnce<T extends HTMLElement>(threshold = 0.5) {
  const [node, setNode] = useState<T | null>(null);
  const [active, setActive] = useState(
    () =>
      typeof window !== "undefined" &&
      (motionReduced() || typeof IntersectionObserver === "undefined"),
  );

  const setRef = useCallback((element: T | null) => setNode(element), []);

  useEffect(() => {
    if (!node || active) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setActive(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, active, threshold]);

  return [setRef, active] as const;
}
