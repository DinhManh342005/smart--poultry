import { useEffect, useRef } from "react";

/**
 * Hiện dần một khối khi cuộn tới. Chỉ một chiều: đã hiện thì không ẩn lại,
 * nên phần phía trên không "biến mất" khi cuộn tiếp.
 *
 * Tôn trọng cả `prefers-reduced-motion` lẫn công tắc Giảm chuyển động của app:
 * khi tắt chuyển động, khối hiện ngay, không trễ và không nhấp nháy.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced || document.documentElement.dataset.motion === "reduce") {
      node.classList.add("is-revealed");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -12% 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return ref;
}
