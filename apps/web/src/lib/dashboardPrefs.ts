import { useCallback, useEffect, useState } from "react";

export type DashboardWidgetId =
  | "kpi"
  | "envChart"
  | "riskGauge"
  | "farmMap"
  | "recentAlerts"
  | "flockProgress"
  | "aiRecommendations"
  | "careChecklist";

export interface DashboardWidgetMeta {
  id: DashboardWidgetId;
  label: string;
  description: string;
}

export const DASHBOARD_WIDGETS: ReadonlyArray<DashboardWidgetMeta> = [
  {
    id: "kpi",
    label: "Thẻ chỉ số tổng quan (KPI)",
    description: "4 thẻ chuồng, lứa nuôi, cảnh báo và thiết bị trực tuyến",
  },
  {
    id: "envChart",
    label: "Biểu đồ môi trường 3 chỉ số",
    description: "Theo dõi Nhiệt độ, Độ ẩm và Khí NH₃ theo từng chuồng",
  },
  {
    id: "riskGauge",
    label: "Đánh giá rủi ro AI",
    description: "Đồng hồ điểm rủi ro (0–100) và đối chiếu chuồng đang xem",
  },
  {
    id: "farmMap",
    label: "Sơ đồ trang trại",
    description: "Thẻ trạng thái môi trường & số con từng chuồng A–D",
  },
  {
    id: "recentAlerts",
    label: "Cảnh báo gần đây",
    description: "Danh sách cảnh báo đang mở cần tiếp nhận xử lý",
  },
  {
    id: "flockProgress",
    label: "Tiến độ lứa nuôi (42 ngày)",
    description: "Ngày tuổi, giai đoạn sinh trưởng và tỷ lệ sống",
  },
  {
    id: "aiRecommendations",
    label: "Đề xuất từ AI",
    description: "Đề xuất vận hành chờ duyệt và lối tắt Điều khiển / Camera",
  },
  {
    id: "careChecklist",
    label: "Checklist chăm sóc hôm nay",
    description: "Đầu việc vệ sinh, nước uống, cân mẫu và tiêm phòng",
  },
];

export type DashboardWidgetVisibility = Record<DashboardWidgetId, boolean>;

const STORAGE_PREFIX = "sp-dashboard-widgets-v1:";

export function createDefaultDashboardVisibility(): DashboardWidgetVisibility {
  return {
    kpi: true,
    envChart: true,
    riskGauge: true,
    farmMap: true,
    recentAlerts: true,
    flockProgress: true,
    aiRecommendations: true,
    careChecklist: true,
  };
}

function storageKeyFor(userKey?: string | null): string {
  const normalized = userKey && userKey.trim() ? userKey.trim().toLowerCase() : "guest";
  return `${STORAGE_PREFIX}${normalized}`;
}

export function loadDashboardVisibility(userKey?: string | null): DashboardWidgetVisibility {
  const defaults = createDefaultDashboardVisibility();
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(storageKeyFor(userKey));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<DashboardWidgetId, unknown>>;
    const next = { ...defaults };
    for (const widget of DASHBOARD_WIDGETS) {
      if (typeof parsed[widget.id] === "boolean") {
        next[widget.id] = parsed[widget.id] as boolean;
      }
    }
    return next;
  } catch {
    return defaults;
  }
}

export function saveDashboardVisibility(
  userKey: string | null | undefined,
  visibility: DashboardWidgetVisibility,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKeyFor(userKey), JSON.stringify(visibility));
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

export function clearDashboardVisibility(userKey?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKeyFor(userKey));
  } catch {
    // Bỏ qua nếu môi trường chặn localStorage
  }
}

export function countVisibleWidgets(visibility: DashboardWidgetVisibility): number {
  return DASHBOARD_WIDGETS.reduce((sum, item) => sum + (visibility[item.id] ? 1 : 0), 0);
}

export function isDefaultDashboardVisibility(visibility: DashboardWidgetVisibility): boolean {
  return DASHBOARD_WIDGETS.every((item) => visibility[item.id]);
}

export function useDashboardWidgets(userKey?: string | null) {
  const [visibility, setVisibility] = useState<DashboardWidgetVisibility>(() =>
    loadDashboardVisibility(userKey),
  );

  // Tải lại cấu hình riêng khi chuyển tài khoản đăng nhập
  const [loadedKey, setLoadedKey] = useState<string | null | undefined>(userKey);
  if (loadedKey !== userKey) {
    setLoadedKey(userKey);
    setVisibility(loadDashboardVisibility(userKey));
  }

  useEffect(() => {
    if (isDefaultDashboardVisibility(visibility)) {
      clearDashboardVisibility(userKey);
    } else {
      saveDashboardVisibility(userKey, visibility);
    }
  }, [userKey, visibility]);

  const toggleWidget = useCallback((id: DashboardWidgetId) => {
    setVisibility((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const resetWidgets = useCallback(() => {
    const defaults = createDefaultDashboardVisibility();
    clearDashboardVisibility(userKey);
    setVisibility(defaults);
  }, [userKey]);

  return {
    visibility,
    visibleCount: countVisibleWidgets(visibility),
    totalCount: DASHBOARD_WIDGETS.length,
    isDefault: isDefaultDashboardVisibility(visibility),
    toggleWidget,
    resetWidgets,
  };
}
