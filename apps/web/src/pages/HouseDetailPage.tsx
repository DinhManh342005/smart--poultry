import { useEffect, useState } from "react";
import { api } from "../api/client";
import {
  HOUSE_STATUS_LABELS,
  METRIC_LABELS,
  METRIC_UNITS,
  QUALITY_LABELS,
} from "../api/labels";
import type { HouseOverview, HouseThreshold, LatestHouseSensors } from "../api/types";
import { houseStatusTone, qualityTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import { formatDate } from "../lib/format";

function formatRange(min?: string, max?: string): string {
  if (min === undefined && max === undefined) {
    return "—";
  }
  return `${min ?? "∞"} – ${max ?? "∞"}`;
}

export function HouseDetailPage({ houseId }: { houseId: string }) {
  const [overview, setOverview] = useState<HouseOverview | null>(null);
  const [thresholds, setThresholds] = useState<HouseThreshold[]>([]);
  const [latest, setLatest] = useState<LatestHouseSensors | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get<HouseOverview>(`/houses/${houseId}/overview`),
      api.get<HouseThreshold[]>(`/houses/${houseId}/thresholds`),
      api.get<LatestHouseSensors>(`/houses/${houseId}/sensors/latest`),
    ])
      .then(([ov, th, lt]) => {
        if (!cancelled) {
          setOverview(ov);
          setThresholds(th);
          setLatest(lt);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được dữ liệu chuồng");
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
  }, [houseId]);

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Đang tải…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page">
        <a className="back-link" href="#/houses">
          ← Quay lại danh sách chuồng
        </a>
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  const house = overview?.house;

  return (
    <div className="page">
      <a className="back-link" href="#/houses">
        ← Quay lại danh sách chuồng
      </a>

      <div className="page-head">
        <h2>
          {house ? `${house.name} (${house.code})` : "Chuồng trại"}
        </h2>
        {house ? (
          <StatusBadge tone={houseStatusTone(house.status)}>
            {HOUSE_STATUS_LABELS[house.status]}
          </StatusBadge>
        ) : null}
      </div>

      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-value">{overview?.deviceCount ?? 0}</div>
          <div className="muted">Thiết bị</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{overview?.flockCount ?? 0}</div>
          <div className="muted">Đàn gà</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{overview?.openAlertCount ?? 0}</div>
          <div className="muted">Cảnh báo đang mở</div>
        </div>
      </div>

      <h3>Cảm biến mới nhất</h3>
      {latest && latest.sensors.length > 0 ? (
        <div className="metric-grid">
          {latest.sensors.map((sensor) => (
            <div key={sensor.id} className="card metric-card">
              <div className="metric-label">{METRIC_LABELS[sensor.metric]}</div>
              <div className="metric-value">
                {sensor.value}{" "}
                <span className="metric-unit">{sensor.unit ?? METRIC_UNITS[sensor.metric]}</span>
              </div>
              <div className="metric-meta">
                <span>{sensor.deviceCode ?? "—"}</span>
                {sensor.qualityStatus ? (
                  <StatusBadge tone={qualityTone(sensor.qualityStatus)}>
                    {QUALITY_LABELS[sensor.qualityStatus]}
                  </StatusBadge>
                ) : null}
              </div>
              <div className="muted small">{formatDate(sensor.measuredAt)}</div>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">Chưa có dữ liệu cảm biến.</p>
      )}

      <h3>Ngưỡng cảnh báo</h3>
      {thresholds.length === 0 ? (
        <p className="muted">Chưa cấu hình ngưỡng.</p>
      ) : (
        <div className="card table-card">
          <table>
            <thead>
              <tr>
                <th>Chỉ số</th>
                <th>Bình thường</th>
                <th>Cảnh báo</th>
                <th>Nguy hiểm</th>
              </tr>
            </thead>
            <tbody>
              {thresholds.map((threshold) => (
                <tr key={threshold.id}>
                  <td>
                    {METRIC_LABELS[threshold.metric]}
                    {threshold.unit ? ` (${threshold.unit})` : ""}
                  </td>
                  <td>{formatRange(threshold.minNormal, threshold.maxNormal)}</td>
                  <td>{formatRange(threshold.minAttention, threshold.maxAttention)}</td>
                  <td>{formatRange(threshold.minCritical, threshold.maxCritical)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
