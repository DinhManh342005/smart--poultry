import { api } from "./client";
import type { Alert, AlertQuery, PageResponse } from "./types";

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
    description: "3/12 điểm đo bị đánh dấu UNCERTAIN trong 6 giờ gần nhất.",
    status: "ACKNOWLEDGED",
    acknowledgedAt: new Date(Date.now() - 30 * 60_000).toISOString(),
    createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
  },
];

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

export function acknowledgeAlert(alertId: string): Promise<Alert> {
  return api.post<Alert>(`/alerts/${alertId}/acknowledge`);
}
