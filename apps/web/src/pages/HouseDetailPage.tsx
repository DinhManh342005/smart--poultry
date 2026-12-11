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
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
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
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Đang tải…
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <a
          href="#/houses"
          className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
        >
          ← Quay lại danh sách chuồng
        </a>
        <div role="alert" className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical">
          {error}
        </div>
      </div>
    );
  }

  const house = overview?.house;

  return (
    <div className="space-y-6">
      <a
        href="#/houses"
        className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
      >
        ← Quay lại danh sách chuồng
      </a>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-foreground">
          {house ? `${house.name} (${house.code})` : "Chuồng trại"}
        </h2>
        {house ? (
          <StatusBadge tone={houseStatusTone(house.status)}>
            {HOUSE_STATUS_LABELS[house.status]}
          </StatusBadge>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-2xl font-bold text-foreground tabular">{overview?.deviceCount ?? 0}</div>
          <div className="mt-1 text-xs text-muted-foreground">Thiết bị</div>
        </Card>
        <Card className="p-4">
          <div className="text-2xl font-bold text-foreground tabular">{overview?.flockCount ?? 0}</div>
          <div className="mt-1 text-xs text-muted-foreground">Đàn gà</div>
        </Card>
        <Card className="p-4">
          <div className="text-2xl font-bold text-foreground tabular">{overview?.openAlertCount ?? 0}</div>
          <div className="mt-1 text-xs text-muted-foreground">Cảnh báo đang mở</div>
        </Card>
      </div>

      <h3 className="text-base font-semibold text-foreground">Cảm biến mới nhất</h3>
      {latest && latest.sensors.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {latest.sensors.map((sensor) => (
            <Card key={sensor.id} className="p-4">
              <div className="text-xs font-semibold text-muted-foreground">
                {METRIC_LABELS[sensor.metric]}
              </div>
              <div className="mt-1 text-2xl font-bold text-foreground tabular">
                {sensor.value}{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  {sensor.unit ?? METRIC_UNITS[sensor.metric]}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-muted-foreground">{sensor.deviceCode ?? "—"}</span>
                {sensor.qualityStatus ? (
                  <StatusBadge tone={qualityTone(sensor.qualityStatus)}>
                    {QUALITY_LABELS[sensor.qualityStatus]}
                  </StatusBadge>
                ) : null}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{formatDate(sensor.measuredAt)}</div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Chưa có dữ liệu cảm biến. Chờ thiết bị IoT gửi telemetry đầu tiên.
        </div>
      )}

      <h3 className="text-base font-semibold text-foreground">Ngưỡng cảnh báo</h3>
      {thresholds.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Chưa cấu hình ngưỡng. Cấu hình ngưỡng nhiệt độ/độ ẩm để hệ thống cảnh báo.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Chỉ số</th>
                <th className="px-4 py-3">Bình thường</th>
                <th className="px-4 py-3">Cảnh báo</th>
                <th className="px-4 py-3">Nguy hiểm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {thresholds.map((threshold) => (
                <tr key={threshold.id} className="transition-colors duration-150 hover:bg-secondary/40">
                  <td className="px-4 py-3">
                    {METRIC_LABELS[threshold.metric]}
                    {threshold.unit ? ` (${threshold.unit})` : ""}
                  </td>
                  <td className="px-4 py-3 tabular">{formatRange(threshold.minNormal, threshold.maxNormal)}</td>
                  <td className="px-4 py-3 tabular">{formatRange(threshold.minAttention, threshold.maxAttention)}</td>
                  <td className="px-4 py-3 tabular">{formatRange(threshold.minCritical, threshold.maxCritical)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
