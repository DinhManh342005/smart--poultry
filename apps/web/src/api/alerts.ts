import { api } from "./client";
import type { Alert, AlertQuery, AlertStatus, PageResponse } from "./types";

export const ALERTS_CHANGED_EVENT = "sp-alerts-changed";

export function notifyAlertsChanged(alerts?: Alert[]): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ALERTS_CHANGED_EVENT, { detail: { alerts } }));
  }
}

export const DEMO_ALERTS: Alert[] = [
  {
    id: "demo-alert-1",
    alertType: "THRESHOLD_EXCEEDED",
    severity: "WARNING",
    houseId: "h-b",
    title: "Nhiệt độ vượt ngưỡng chú ý",
    description: "Chuồng B ghi nhận 29,8°C trong 3 lần đo liên tiếp, cao hơn ngưỡng chú ý 28,9°C.",
    status: "OPEN",
    createdAt: new Date(Date.now() - 18 * 60_000).toISOString(),
  },
  {
    id: "demo-alert-2",
    alertType: "DEVICE_OFFLINE",
    severity: "CRITICAL",
    houseId: "h-d",
    title: "Cảm biến NH₃ mất kết nối",
    description:
      "Thiết bị IOT-D-TH không gửi dữ liệu 42 phút. Kiểm tra nguồn và sóng tại chuồng D.",
    status: "OPEN",
    createdAt: new Date(Date.now() - 42 * 60_000).toISOString(),
  },
  {
    id: "demo-alert-3",
    alertType: "DATA_QUALITY",
    severity: "INFO",
    houseId: "h-c",
    title: "Dữ liệu độ ẩm không ổn định",
    description: "3/12 điểm đo bị đánh dấu chưa chắc chắn (cần kiểm tra) trong 6 giờ gần nhất.",
    status: "ACKNOWLEDGED",
    acknowledgedAt: new Date(Date.now() - 30 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
  },
  {
    id: "demo-alert-4",
    alertType: "FORECAST_WARNING",
    severity: "WARNING",
    houseId: "h-a",
    title: "Dự báo nhiệt độ chuồng A tăng 1,6°C sau 60 phút",
    description: "Khuyến nghị kiểm tra rèm thông gió trước khung giờ nắng đỉnh điểm.",
    status: "IN_PROGRESS",
    createdAt: new Date(Date.now() - 125 * 60_000).toISOString(),
  },
];

let demoAlertStore: Alert[] = DEMO_ALERTS.map((item) => ({ ...item }));

export function getDemoAlerts(): Alert[] {
  return demoAlertStore;
}

export function resetDemoAlerts(): void {
  demoAlertStore = DEMO_ALERTS.map((item) => ({ ...item }));
}

export function mutateDemoAlertStatus(alertId: string, status: AlertStatus): Alert | null {
  let updated: Alert | null = null;
  const nowIso = new Date().toISOString();
  demoAlertStore = demoAlertStore.map((item) => {
    if (item.id !== alertId) return item;
    updated = {
      ...item,
      status,
      ...(status === "ACKNOWLEDGED" ? { acknowledgedAt: nowIso } : {}),
      ...(status === "RESOLVED" || status === "DISMISSED" ? { resolvedAt: nowIso } : {}),
    };
    return updated;
  });
  if (updated) {
    notifyAlertsChanged(demoAlertStore);
  }
  return updated;
}

export function buildAlertQuery(query: AlertQuery): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });
  const search = params.toString();
  return search ? `/alerts?${search}` : "/alerts";
}

export function fetchAlerts(query: AlertQuery = {}): Promise<PageResponse<Alert>> {
  return api.get<PageResponse<Alert>>(buildAlertQuery(query));
}

export async function acknowledgeAlert(alertId: string): Promise<Alert> {
  const updated = await api.post<Alert>(`/alerts/${alertId}/acknowledge`);
  notifyAlertsChanged();
  return updated;
}

export async function updateAlertStatus(alertId: string, status: AlertStatus): Promise<Alert> {
  const updated = await api.post<Alert>(`/alerts/${alertId}/status`, { status });
  notifyAlertsChanged();
  return updated;
}
