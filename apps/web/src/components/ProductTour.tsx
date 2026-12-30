import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { navigate, useHashRoute } from "../hooks/useHashRoute";
import { useMotionPreference } from "../lib/motion";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";

interface TourStep {
  selector: string;
  title: string;
  description: string;
}

interface TourDefinition {
  id: string;
  label: string;
  requiresDashboard?: boolean;
  steps: TourStep[];
}

const DASHBOARD_TOUR: TourDefinition = {
  id: "dashboard",
  label: "Bảng điều khiển",
  requiresDashboard: true,
  steps: [
    {
      selector: '[data-tour="kpi"]',
      title: "1. Bức tranh sức khỏe trang trại",
      description:
        "Theo dõi nhanh 4 chỉ số cốt lõi: số chuồng đang gửi dữ liệu, lứa nuôi hoạt động, cảnh báo đang mở và thiết bị trực tuyến. Bấm từng thẻ để đi thẳng vào phân hệ chi tiết.",
    },
    {
      selector: '[data-tour="env-chart"]',
      title: "2. Biểu đồ môi trường 3 chỉ số",
      description:
        "Quan sát đồng thời Nhiệt độ (°C), Độ ẩm (%) và Khí NH₃ (ppm) theo chuồng A–D. Bấm tab từng chỉ số để xem trục đo và đường ngưỡng chú ý riêng, hoặc rê chuột để xem chi tiết điểm đo.",
    },
    {
      selector: '[data-tour="risk-gauge"]',
      title: "3. Đánh giá rủi ro AI & đối chiếu chuồng",
      description:
        "Đồng hồ tổng hợp điểm rủi ro (0–100) từ cảm biến IoT, cảnh báo và dữ liệu đàn. Khi đổi chuồng bên trái, 3 thông số dưới đáy tự động cập nhật theo chuồng đang xem.",
    },
    {
      selector: '[data-tour="care-checklist"]',
      title: "4. Checklist chăm sóc & tiêm phòng hôm nay",
      description:
        "Theo dõi trực tiếp tiến độ các đầu việc hằng ngày (đảo trấu, xả ống nước, cân mẫu, tiêm phòng), tự lưu đã làm và hỗ trợ Hoàn tác nếu bấm nhầm.",
    },
    {
      selector: '[data-tour="sidebar-nav"]',
      title: "5. Thanh điều hướng phân hệ chuyên sâu",
      description:
        "Chuyển nhanh giữa Giám sát IoT, Điều khiển an toàn (Safe-State), Cảnh báo, Camera AI Vision (YOLO11s), Báo cáo và Đồng hồ mô phỏng (Ctrl+K để tìm nhanh mọi trang).",
    },
  ],
};

const IOT_TOUR: TourDefinition = {
  id: "iot",
  label: "Giám sát IoT",
  steps: [
    {
      selector: '[data-tour="iot-controls"]',
      title: "1. Chuyển chuồng & lối tắt điều khiển",
      description:
        "Chuyển nhanh giữa các chuồng nuôi để đọc telemetry mới nhất, làm mới dữ liệu trực tiếp hoặc nhảy sang trang Điều khiển thiết bị khi phát hiện chỉ số vượt ngưỡng.",
    },
    {
      selector: '[data-tour="iot-sensors"]',
      title: "2. Thẻ cảm biến & thước đo 3 vùng ngưỡng",
      description:
        "Mỗi cảm biến hiển thị giá trị tức thời, biểu đồ xu hướng 24 giờ và thước đo 3 vùng (Bình thường · Chú ý · Nguy hiểm) kèm kim chỉ thị trượt theo ngưỡng cấu hình riêng của chuồng.",
    },
    {
      selector: '[data-tour="iot-history"]',
      title: "3. Lịch sử mẫu đo & lọc theo chỉ số",
      description:
        "Tra cứu các mẫu đo cảm biến gần đây nhất theo từng chỉ số (Nhiệt độ, Độ ẩm, Khí NH₃) kèm mã thiết bị và trạng thái chất lượng tín hiệu.",
    },
  ],
};

const CONTROL_TOUR: TourDefinition = {
  id: "control",
  label: "Điều khiển thiết bị",
  steps: [
    {
      selector: '[data-tour="control-safety"]',
      title: "1. Rào chắn an toàn (Safe-State)",
      description:
        "Mọi lệnh chấp hành đều đi qua chính sách an toàn ở Backend: tự chặn khi cảm biến lỗi hoặc trễ tín hiệu, và tự đưa thiết bị về trạng thái an toàn khi mất kết nối. AI không bao giờ điều khiển trực tiếp.",
    },
    {
      selector: '[data-tour="control-actuators"]',
      title: "2. Bật/Tắt & chỉnh công suất chấp hành",
      description:
        "Điều khiển trực tiếp Quạt thông gió, Đèn sưởi úm và Đèn chiếu sáng bằng công tắc trượt 2 trạng thái (Bật/Tắt), chọn nhanh mức tốc độ quạt (40–100%) hoặc mục tiêu nhiệt độ sưởi.",
    },
    {
      selector: '[data-tour="control-recommendations"]',
      title: "3. Duyệt đề xuất điều khiển từ AI",
      description:
        "Khi AI hoặc quy tắc cảnh báo phát hiện rủi ro, đề xuất sẽ chờ tại đây để quản lý bấm Chấp nhận hoặc Từ chối — trạng thái được đồng bộ ngay về Bảng điều khiển.",
    },
  ],
};

const CAMERA_TOUR: TourDefinition = {
  id: "camera",
  label: "Camera & AI Vision",
  steps: [
    {
      selector: '[data-tour="camera-controls"]',
      title: "1. Cấu hình suy luận & lớp phủ trực quan",
      description:
        "Chọn chuồng gắn kèm, ngưỡng tự tin YOLO và bật/tắt linh hoạt 3 lớp phủ trực quan: Khung nhận diện cá thể, 3 vùng Trái/Giữa/Phải và cụm tụ đàn DBSCAN.",
    },
    {
      selector: '[data-tour="camera-frame"]',
      title: "2. Khung hình YOLO11s & 3 chỉ số đếm",
      description:
        "Quan sát ảnh hoặc video chuồng được gắn khung nhận diện cá thể kèm 3 thông số tức thời: số cá thể trong khung, độ tự tin trung bình và thời gian suy luận (ms).",
    },
    {
      selector: '[data-tour="camera-zones"]',
      title: "3. Cảnh báo tụ đàn & phân bố 3 vùng",
      description:
        "Phát hiện sớm hiện tượng gà tụ sát thành cụm dày (dấu hiệu lạnh hoặc gió lùa) bằng DBSCAN, so sánh mật độ 3 vùng Trái/Giữa/Phải và truy xuất nguồn gốc tệp media.",
    },
  ],
};

const AI_TOUR: TourDefinition = {
  id: "ai",
  label: "AI Insights",
  steps: [
    {
      selector: '[data-tour="ai-tabs"]',
      title: "1. Ba chế độ phân tích thông minh",
      description:
        "Chuyển đổi giữa Đánh giá rủi ro tổng hợp, Dự báo môi trường ngắn hạn (+15/+30/+60 phút) và Phát hiện bất thường chuỗi thời gian (Rolling Z-score & IQR) cho từng chuồng.",
    },
    {
      selector: '[data-tour="ai-analysis"]',
      title: "2. Bằng chứng quan sát & yếu tố đóng góp",
      description:
        "Mọi kết quả phân tích đều đi kèm bằng chứng cụ thể từ cảm biến, giai đoạn đàn và đề xuất tham khảo minh bạch để người vận hành dễ kiểm chứng.",
    },
    {
      selector: '[data-tour="ai-camera-link"]',
      title: "3. Kết nối liền mạch sang Camera & Điều khiển",
      description:
        "Từ phân tích số liệu môi trường, chuyển nhanh sang Camera & AI Vision để đối chiếu hình ảnh hành vi đàn gà hoặc sang Điều khiển để duyệt hành động can thiệp.",
    },
  ],
};

function resolveTourForRoute(route: string): TourDefinition {
  if (route.startsWith("/iot") || route.startsWith("/devices")) return IOT_TOUR;
  if (route.startsWith("/control")) return CONTROL_TOUR;
  if (route.startsWith("/camera")) return CAMERA_TOUR;
  if (route.startsWith("/ai")) return AI_TOUR;
  return DASHBOARD_TOUR;
}

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function ProductTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const route = useHashRoute();
  const { reduced } = useMotionPreference();
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);

  const tour = resolveTourForRoute(route);
  const steps = tour.steps;
  const safeStepIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeStepIndex] ?? steps[0]!;
  const selector = step.selector;

  const handleClose = useCallback(() => {
    setStepIndex(0);
    onClose();
  }, [onClose]);

  // Chỉ chuyển về Bảng điều khiển nếu trang hiện tại không có tour ngữ cảnh riêng
  useEffect(() => {
    if (!open) return;
    if (tour.requiresDashboard && route !== "/" && route !== "") {
      navigate("/");
    }
  }, [open, route, tour.requiresDashboard]);

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const target = document.querySelector<HTMLElement>(selector);
      if (!target) {
        setRect(null);
        return;
      }
      const r = target.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setRect(null);
        return;
      }
      const pad = 6;
      setRect({
        top: Math.max(8, r.top - pad),
        left: Math.max(8, r.left - pad),
        width: Math.min(window.innerWidth - 16, r.width + pad * 2),
        height: Math.min(window.innerHeight - 16, r.height + pad * 2),
      });
    };

    const el = document.querySelector<HTMLElement>(selector);
    if (
      el &&
      selector !== '[data-tour="sidebar-nav"]' &&
      typeof el.scrollIntoView === "function"
    ) {
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    }
    const timer = window.setTimeout(measure, reduced ? 40 : 240);
    const retryTimer = window.setTimeout(measure, 620);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(retryTimer);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, selector, reduced, route]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setStepIndex((i) => Math.min(steps.length - 1, i + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, handleClose, steps.length]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  const cardWidth = Math.min(360, window.innerWidth - 24);
  const cardHeightEstimate = 215;

  let cardTop = Math.round(window.innerHeight / 2 - cardHeightEstimate / 2);
  let cardLeft = Math.round(window.innerWidth / 2 - cardWidth / 2);

  if (rect) {
    const spaceBelow = window.innerHeight - (rect.top + rect.height);
    const spaceRight = window.innerWidth - (rect.left + rect.width);

    if (step.selector === '[data-tour="sidebar-nav"]' && spaceRight >= cardWidth + 24) {
      cardLeft = Math.round(rect.left + rect.width + 16);
      cardTop = Math.round(Math.min(window.innerHeight - cardHeightEstimate - 16, Math.max(72, rect.top + 32)));
    } else if (spaceBelow >= cardHeightEstimate + 18) {
      cardTop = Math.round(rect.top + rect.height + 14);
      cardLeft = Math.round(Math.min(window.innerWidth - cardWidth - 16, Math.max(16, rect.left)));
    } else if (rect.top >= cardHeightEstimate + 18) {
      cardTop = Math.round(rect.top - cardHeightEstimate - 14);
      cardLeft = Math.round(Math.min(window.innerWidth - cardWidth - 16, Math.max(16, rect.left)));
    } else {
      cardTop = Math.round(Math.max(16, window.innerHeight - cardHeightEstimate - 20));
      cardLeft = Math.round(Math.min(window.innerWidth - cardWidth - 16, Math.max(16, rect.left + 12)));
    }
  }

  const isFirst = safeStepIndex === 0;
  const isLast = safeStepIndex === steps.length - 1;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn nhanh giao diện Smart Poultry"
      className="fixed inset-0 z-[70]"
    >
      {/* Lớp nền mờ bấm ra ngoài để đóng */}
      <div
        className="absolute inset-0"
        style={!rect ? { backgroundColor: "rgb(2 6 14 / 0.62)" } : undefined}
        onClick={handleClose}
        aria-hidden
      />

      {/* Khung spotlight sáng viền hổ phách trượt mượt tới từng khu vực */}
      {rect ? (
        <div
          aria-hidden
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow:
              "0 0 0 9999px rgb(2 6 14 / 0.62), 0 0 0 2px var(--primary), 0 0 28px rgb(245 158 11 / 0.42)",
          }}
          className={cn(
            "pointer-events-none fixed rounded-2xl",
            !reduced &&
              "transition-[top,left,width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          )}
        />
      ) : null}

      {/* Thẻ giải thích kính nổi */}
      <div
        style={{ top: cardTop, left: cardLeft, width: cardWidth }}
        className={cn(
          "glass-popover fixed z-10 rounded-2xl border p-4 shadow-2xl",
          !reduced && "transition-[top,left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary-text">
            <Sparkles className="h-3 w-3" aria-hidden />
            {tour.label} · {safeStepIndex + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng hướng dẫn"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <h3 className="mt-2.5 text-sm font-bold text-foreground">{step.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{step.description}</p>
        {!rect && tour.id === "dashboard" && step.selector !== '[data-tour="sidebar-nav"]' ? (
          <p className="mt-2 rounded-lg border border-border/70 bg-secondary/45 px-2.5 py-1.5 text-[11px] text-muted-foreground">
            Khu vực này hiện đang ẩn trong mục <strong>Tuỳ chỉnh</strong> của Bảng điều khiển.
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3">
          <div className="flex items-center gap-1.5" aria-hidden>
            {steps.map((_, idx) => (
              <span
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-[width,background-color] duration-200",
                  idx === safeStepIndex ? "w-5 bg-primary" : "w-1.5 bg-border",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
                Trước
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={handleClose}>
                Bỏ qua
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                if (isLast) {
                  handleClose();
                } else {
                  setStepIndex((i) => Math.min(steps.length - 1, i + 1));
                }
              }}
            >
              {isLast ? "Hoàn tất" : "Tiếp"}
              {!isLast ? <ChevronRight className="h-3.5 w-3.5" aria-hidden /> : null}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
