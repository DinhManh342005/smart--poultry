import { useEffect, useRef } from "react";
import { useMotionPreference } from "./motion";

/** Easing mượt cho nét vẽ đồ thị và chấm dẫn đầu (bắt đầu gọn, phanh dịu ở điểm cuối). */
export function easeOutCubic(progress: number): number {
  const clamped = Math.min(1, Math.max(0, progress));
  return 1 - Math.pow(1 - clamped, 3);
}

/** Độ mờ vùng gradient dưới đường cong: hiện dần từ nửa sau nhịp vẽ để không che nét chạy. */
export function areaOpacityAt(progress: number): number {
  if (progress <= 0.35) return 0;
  return Math.min(1, (progress - 0.35) / 0.65);
}

function osReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export interface UsePathDrawOptions {
  /** Chuỗi SVG path `d` — thay đổi sẽ chạy lại nhịp vẽ. */
  pathD: string;
  /** Toạ độ điểm cuối để neo chấm khi đứng yên hoặc tắt chuyển động. */
  endPoint: { x: number; y: number };
  /** Bật chạy khi đồ thị đã vào khung nhìn. */
  animate: boolean;
  /** Thời lượng vẽ (ms). */
  duration?: number;
  /** Độ trễ trước khi bắt đầu vẽ (ms). */
  delay?: number;
}

/**
 * Đồng bộ tuyệt đối đường vẽ (`stroke-dashoffset`) với chấm dẫn đầu (`getPointAtLength`)
 * và vùng tô mờ bên dưới trong cùng một vòng `requestAnimationFrame` (không gây React re-render).
 */
export function usePathDraw({
  pathD,
  endPoint,
  animate,
  duration = 850,
  delay = 80,
}: UsePathDrawOptions) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const dotRef = useRef<SVGGElement | null>(null);
  const areaRef = useRef<SVGPathElement | null>(null);
  const { reduced: userReduced } = useMotionPreference();

  const endX = endPoint.x;
  const endY = endPoint.y;

  useEffect(() => {
    const path = pathRef.current;
    const dot = dotRef.current;
    const area = areaRef.current;
    if (!path) return;

    const snapFinal = () => {
      path.style.strokeDasharray = "none";
      path.style.strokeDashoffset = "0";
      if (dot) {
        dot.setAttribute("transform", `translate(${endX.toFixed(2)} ${endY.toFixed(2)})`);
        dot.style.opacity = "1";
      }
      if (area) {
        area.style.opacity = "1";
      }
    };

    const reduced = userReduced || osReducedMotion();
    if (reduced || typeof path.getTotalLength !== "function") {
      snapFinal();
      return;
    }

    const total = path.getTotalLength();
    if (!Number.isFinite(total) || total <= 0) {
      snapFinal();
      return;
    }

    path.style.strokeDasharray = `${total}`;
    path.style.strokeDashoffset = `${total}`;
    if (area) {
      area.style.opacity = "0";
    }

    if (!animate) {
      if (dot) {
        dot.style.opacity = "0";
      }
      return;
    }

    const startPoint = path.getPointAtLength(0);
    if (dot) {
      dot.setAttribute(
        "transform",
        `translate(${startPoint.x.toFixed(2)} ${startPoint.y.toFixed(2)})`,
      );
      dot.style.opacity = "0";
    }

    let frame = 0;
    const origin = performance.now() + delay;

    const tick = (now: number) => {
      if (now < origin) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      const raw = Math.min(1, (now - origin) / duration);
      const eased = easeOutCubic(raw);
      const drawn = total * eased;

      path.style.strokeDashoffset = `${Math.max(0, total - drawn)}`;
      if (dot) {
        const pt = path.getPointAtLength(drawn);
        dot.setAttribute("transform", `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`);
        dot.style.opacity = `${Math.min(1, raw * 6)}`;
      }
      if (area) {
        area.style.opacity = `${areaOpacityAt(raw)}`;
      }

      if (raw < 1) {
        frame = window.requestAnimationFrame(tick);
      } else {
        snapFinal();
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
      }
    };
  }, [pathD, endX, endY, animate, duration, delay, userReduced]);

  return { pathRef, dotRef, areaRef };
}
