import { useEffect, useRef } from "react";

const BAND = 360;

/**
 * Reveal theo con lăn: khối trượt lên khỏi mép dưới thì hiện dần, và mờ dần
 * khi bị đẩy ngược xuống dưới mép (lăn chuột lên). Đi qua mép trên thì giữ
 * nguyên — cuộn xuống rồi không mất nội dung.
 *
 * Ghi tiến độ vào CSS var `--reveal-p` (0..1) để CSS lo opacity/transform.
 * Tắt chuyển động (`prefers-reduced-motion` hoặc `data-motion="reduce"`) thì
 * luôn gán 1, không nghe scroll.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const reduced =
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      document.documentElement.dataset.motion === "reduce";

    if (reduced) {
      node.style.setProperty("--reveal-p", "1");
      return;
    }

    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = node.getBoundingClientRect();
      const band = Math.min(BAND, Math.max(120, rect.height));
      const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / band));
      node.style.setProperty("--reveal-p", progress.toFixed(3));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
