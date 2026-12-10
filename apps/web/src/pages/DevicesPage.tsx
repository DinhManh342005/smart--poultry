import { useEffect, useState } from "react";
import { api } from "../api/client";
import { DEVICE_STATUS_LABELS, DEVICE_TYPE_LABELS } from "../api/labels";
import type { Device, PageResponse } from "../api/types";
import { deviceStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { formatDate } from "../lib/format";
import { Spinner } from "../components/ui/spinner";

export function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<PageResponse<Device>>("/devices?page=0&size=100")
      .then((page) => {
        if (!cancelled) {
          setDevices(page.content);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách thiết bị");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-foreground">Thiết bị</h2>
      </div>

      {error ? (
        <div role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang tải…
        </div>
      ) : devices.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Chưa có thiết bị nào. Đăng ký thiết bị IoT để bắt đầu thu thập dữ liệu.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Mã thiết bị</th>
                <th className="px-4 py-3">Loại</th>
                <th className="px-4 py-3">Vùng</th>
                <th className="px-4 py-3">Giao thức</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3">Lần cuối hoạt động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {devices.map((device) => (
                <tr key={device.id} className="transition-colors duration-150 hover:bg-secondary/40">
                  <td className="px-4 py-3 font-mono text-xs">{device.deviceCode}</td>
                  <td className="px-4 py-3">{DEVICE_TYPE_LABELS[device.deviceType]}</td>
                  <td className="px-4 py-3">{device.zoneId ?? "—"}</td>
                  <td className="px-4 py-3">{device.protocol}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={deviceStatusTone(device.status)}>
                      {DEVICE_STATUS_LABELS[device.status]}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3">{formatDate(device.lastSeenAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
