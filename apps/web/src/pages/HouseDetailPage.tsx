import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { buildDemoHouseDetail } from "../api/farms";
import { DEMO_ENVIRONMENT, fetchEnvironmentReport } from "../api/reports";
import { HOUSE_STATUS_LABELS, METRIC_LABELS, METRIC_UNITS, QUALITY_LABELS } from "../api/labels";
import type {
  HouseEnvironmentReport,
  HouseOverview,
  HouseThreshold,
  LatestHouseSensors,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { houseStatusTone, qualityTone } from "../components/badges";
import { CountUpValue, SmoothNumber } from "../components/MotionPrimitives";
import { Sparkline } from "../components/Sparkline";
import { StatusBadge } from "../components/StatusBadge";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatNumber } from "../lib/format";

function formatRange(min?: string | number, max?: string | number): string {
  if (min === undefined && max === undefined) {
    return "—";
  }
  return `${min ?? "∞"} – ${max ?? "∞"}`;
}

function formatHouseHeading(name: string, code: string): string {
  const escaped = code.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return name;
  return new RegExp(`(^|[\\s—–\\-(])${escaped}($|[\\s—–\\-)])`, "i").test(name)
    ? name
    : `${name} (${code})`;
}

export function HouseDetailPage({ houseId }: { houseId: string }) {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const allowedHouse = canAccessHouse(houseId);
  const demoDetail = useMemo(
    () => (isDemo ? buildDemoHouseDetail(houseId) : null),
    [isDemo, houseId],
  );

  const [overview, setOverview] = useState<HouseOverview | null>(null);
  const [thresholds, setThresholds] = useState<HouseThreshold[]>([]);
  const [latest, setLatest] = useState<LatestHouseSensors | null>(null);
  const [environment, setEnvironment] = useState<HouseEnvironmentReport | null>(null);
  const [loading, setLoading] = useState(!isDemo && allowedHouse);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo || !allowedHouse) return;
    let cancelled = false;
    Promise.all([
      api.get<HouseOverview>(`/houses/${houseId}/overview`),
      api.get<HouseThreshold[]>(`/houses/${houseId}/thresholds`),
      api.get<LatestHouseSensors>(`/houses/${houseId}/sensors/latest`),
      fetchEnvironmentReport(houseId, 24).catch((err: unknown) => {
        console.warn("Không tải được xu hướng 24 giờ", err);
        return null;
      }),
    ])
      .then(([ov, th, lt, env]) => {
        if (!cancelled) {
          setOverview(ov);
          setThresholds(th);
          setLatest(lt);
          setEnvironment(env);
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
  }, [isDemo, houseId, allowedHouse]);

  const shownOverview = demoDetail ? demoDetail.overview : overview;
  const shownThresholds = demoDetail ? demoDetail.thresholds : thresholds;
  const shownLatest = demoDetail ? demoDetail.latest : latest;
  const shownEnvironment = demoDetail
    ? { ...DEMO_ENVIRONMENT, house: demoDetail.overview.house }
    : environment;

  if (isStaffOnly && !allowedHouse) {
    return (
      <div className="space-y-4">
        <a
          href="#/farms"
          className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
        >
          ← Quay lại Trang trại & Chuồng
        </a>
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-4 py-3 text-sm text-critical"
        >
          Bạn không có quyền truy cập chuồng này. Tài khoản STAFF chỉ được thao tác trên các chuồng
          được phân công.
        </div>
      </div>
    );
  }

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
          href="#/farms"
          className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
        >
          ← Quay lại Trang trại & Chuồng
        </a>
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      </div>
    );
  }

  const house = shownOverview?.house;

  return (
    <div className="cine-page space-y-6">
      <a
        href="#/farms"
        className="inline-block text-sm text-primary-text underline-offset-4 hover:underline"
      >
        ← Quay lại Trang trại & Chuồng
      </a>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            {house ? formatHouseHeading(house.name, house.code) : "Chuồng trại"}
          </h1>
          {isDemo ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Đang xem dữ liệu mẫu (mô phỏng) — không kết nối backend.
            </p>
          ) : null}
        </div>
        {house ? (
          <StatusBadge tone={houseStatusTone(house.status)}>
            {HOUSE_STATUS_LABELS[house.status]}
          </StatusBadge>
        ) : null}
      </div>

      <div className="cine-stagger grid gap-3 sm:grid-cols-3">
        <Card className="cine-interactive p-4">
          <div className="text-2xl font-bold text-foreground tabular">
            <CountUpValue value={shownOverview?.deviceCount ?? 0} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Thiết bị</div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-2xl font-bold text-foreground tabular">
            <CountUpValue value={shownOverview?.flockCount ?? 0} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Đàn gà</div>
        </Card>
        <Card className="cine-interactive p-4">
          <div className="text-2xl font-bold text-foreground tabular">
            <CountUpValue value={shownOverview?.openAlertCount ?? 0} />
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Cảnh báo đang mở</div>
        </Card>
      </div>

      <h3 className="text-base font-semibold text-foreground">Cảm biến mới nhất</h3>
      {shownLatest && shownLatest.sensors.length > 0 ? (
        <div className="space-y-4">
          {Array.from(
            shownLatest.sensors.reduce((acc, s) => {
              const zone = s.zoneId?.trim() || "Toàn chuồng";
              const list = acc.get(zone) ?? [];
              list.push(s);
              acc.set(zone, list);
              return acc;
            }, new Map<string, typeof shownLatest.sensors>()),
          )
            .sort(([a], [b]) =>
              a === "Toàn chuồng" ? 1 : b === "Toàn chuồng" ? -1 : a.localeCompare(b, "vi"),
            )
            .map(([zone, zoneSensors]) => (
              <div key={zone} className="space-y-2">
                <div className="flex items-center gap-2">
                  <StatusBadge tone="secondary">Khu vực: {zone}</StatusBadge>
                </div>
                <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {zoneSensors.map((sensor) => (
                    <Card key={sensor.id} className="cine-interactive p-4">
                      <div className="text-xs font-semibold text-muted-foreground">
                        {METRIC_LABELS[sensor.metric]}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-foreground tabular">
                        <SmoothNumber
                          value={Number.isFinite(Number(sensor.value)) ? Number(sensor.value) : null}
                          decimals={sensor.metric === "TEMPERATURE" ? 1 : 0}
                        />{" "}
                        <span className="text-sm font-medium text-muted-foreground">
                          {sensor.unit ?? METRIC_UNITS[sensor.metric]}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs text-muted-foreground">
                          {sensor.deviceCode ?? "—"}
                        </span>
                        {sensor.qualityStatus ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>Tín hiệu:</span>
                            <StatusBadge tone={qualityTone(sensor.qualityStatus)}>
                              {QUALITY_LABELS[sensor.qualityStatus]}
                            </StatusBadge>
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {formatDate(sensor.measuredAt)}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="glass-surface rounded-2xl border p-8 text-center text-sm text-muted-foreground">
          Chưa có dữ liệu cảm biến. Chờ thiết bị IoT gửi telemetry đầu tiên.
        </div>
      )}

      <h3 className="text-base font-semibold text-foreground">Ngưỡng cảnh báo</h3>
      {shownThresholds.length === 0 ? (
        <div className="glass-surface rounded-2xl border p-8 text-center text-sm text-muted-foreground">
          Chưa cấu hình ngưỡng. Cấu hình ngưỡng nhiệt độ/độ ẩm để hệ thống cảnh báo.
        </div>
      ) : (
        <div className="glass-surface overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Chỉ số</th>
                <th className="px-4 py-3">Bình thường</th>
                <th className="px-4 py-3">Cảnh báo</th>
                <th className="px-4 py-3">Nguy hiểm</th>
              </tr>
            </thead>
            <tbody className="cine-rows divide-y divide-border">
              {shownThresholds.map((threshold) => (
                <tr
                  key={threshold.id}
                  className="transition-colors duration-150 hover:bg-secondary/40"
                >
                  <td className="px-4 py-3">
                    {METRIC_LABELS[threshold.metric]}
                    {threshold.unit ? ` (${threshold.unit})` : ""}
                  </td>
                  <td className="px-4 py-3 tabular">
                    {formatRange(threshold.minNormal, threshold.maxNormal)}
                  </td>
                  <td className="px-4 py-3 tabular">
                    {formatRange(threshold.minAttention, threshold.maxAttention)}
                  </td>
                  <td className="px-4 py-3 tabular">
                    {formatRange(threshold.minCritical, threshold.maxCritical)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">Xu hướng 24 giờ</h3>
        <a
          href="#/reports"
          className="text-sm text-primary-text underline-offset-4 hover:underline"
        >
          Báo cáo chi tiết →
        </a>
      </div>
      {shownEnvironment && shownEnvironment.metrics.length > 0 ? (
        <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shownEnvironment.metrics.map((metric) => (
            <Card key={metric.metric} className="cine-interactive p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>{METRIC_LABELS[metric.metric] ?? metric.metric}</span>
                <span className="tabular">{metric.sampleCount} mẫu</span>
              </div>
              <div className="mt-1 flex items-end justify-between gap-2">
                <div>
                  <div className="text-2xl font-bold text-foreground tabular">
                    <SmoothNumber
                      value={
                        metric.latestValue !== null && metric.latestValue !== undefined
                          ? Number(metric.latestValue)
                          : null
                      }
                      decimals={metric.metric === "TEMPERATURE" ? 1 : 0}
                    />{" "}
                    <span className="text-sm font-medium text-muted-foreground">
                      {metric.unit ?? METRIC_UNITS[metric.metric]}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground tabular">
                    {formatNumber(metric.minValue)} – {formatNumber(metric.maxValue)}
                  </div>
                </div>
                <Sparkline
                  series={metric.series}
                  label={`Xu hướng ${METRIC_LABELS[metric.metric] ?? metric.metric} 24 giờ`}
                />
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="glass-surface rounded-2xl border p-8 text-center text-sm text-muted-foreground">
          Chưa có dữ liệu 24 giờ cho chuồng này.
        </div>
      )}
    </div>
  );
}
