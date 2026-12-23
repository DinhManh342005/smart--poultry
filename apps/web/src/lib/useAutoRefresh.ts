import { useEffect, useRef } from "react";

/**
 * Tự động làm mới dữ liệu ngầm theo chu kỳ khi tab trình duyệt đang hiển thị.
 * Tạm dừng khi người dùng chuyển sang tab khác để tránh lãng phí tài nguyên.
 */
export function useAutoRefresh(onRefresh: () => void, intervalMs: number, enabled: boolean): void {
  const callbackRef = useRef(onRefresh);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled || intervalMs <= 0) {
      return;
    }

    const tick = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        callbackRef.current();
      }
    };

    const timer = window.setInterval(tick, intervalMs);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        callbackRef.current();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [intervalMs, enabled]);
}
