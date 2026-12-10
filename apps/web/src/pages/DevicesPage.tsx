import { useEffect, useState } from "react";
import { api } from "../api/client";
import { DEVICE_STATUS_LABELS, DEVICE_TYPE_LABELS } from "../api/labels";
import type { Device, PageResponse } from "../api/types";
import { deviceStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { formatDate } from "../lib/format";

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
    <div className="page">
      <div className="page-head">
        <h2>Thiết bị</h2>
      </div>

      {error ? <div className="alert alert-danger">{error}</div> : null}

      {loading ? (
        <p className="muted">Đang tải…</p>
      ) : devices.length === 0 ? (
        <p className="muted">Chưa có thiết bị nào.</p>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Mã thiết bị</th>
                <th>Loại</th>
                <th>Vùng</th>
                <th>Giao thức</th>
                <th>Trạng thái</th>
                <th>Lần cuối hoạt động</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((device) => (
                <tr key={device.id}>
                  <td>{device.deviceCode}</td>
                  <td>{DEVICE_TYPE_LABELS[device.deviceType]}</td>
                  <td>{device.zoneId ?? "—"}</td>
                  <td>{device.protocol}</td>
                  <td>
                    <StatusBadge tone={deviceStatusTone(device.status)}>
                      {DEVICE_STATUS_LABELS[device.status]}
                    </StatusBadge>
                  </td>
                  <td>{formatDate(device.lastSeenAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
