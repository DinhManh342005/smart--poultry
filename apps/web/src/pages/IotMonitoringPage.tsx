import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Droplets,
  Gauge,
  History,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Thermometer,
  Wifi,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { buildDemoHouseDetail, DEMO_HOUSES, fetchHouses, fetchHouseThresholds } from "../api/farms";
import { fetchHouseSensorHistory, fetchLatestHouseSensors } from "../api/devices";
import { DEMO_ENVIRONMENT, fetchEnvironmentReport } from "../api/reports";
import { METRIC_LABELS, METRIC_UNITS, QUALITY_LABELS } from "../api/labels";
import type {
  EnvironmentMetricSummary,
  House,
  HouseThreshold,
  SensorMetric,
  SensorReading,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { qualityTone } from "../components/badges";
import { Sparkline } from "../components/Sparkline";
import { SmoothNumber } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate, formatNumber, formatRelative } from "../lib/format";
import { useMotionPreference } from "../lib/motion";
import { useAutoRefresh } from "../lib/useAutoRefresh";
import { useInViewOnce } from "../lib/useInViewOnce";
import { cn } from "../lib/utils";
import { DevicesPage } from "./DevicesPage";

type Level = "normal" | "attention" | "critical" | "unknown";

const LEVEL_LABEL: Record<Level, string> = {
  normal: "Bình thường",
  attention: "Chú ý",
  critical: "Nguy hiểm",
  unknown: "Chưa có ngưỡng",
};

const LEVEL_TONE: Record<Level, BadgeTone> = {
  normal: "normal",
  attention: "warning",
  critical: "critical",
  unknown: "secondary",
};

function num(raw?: string | number): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function classifyReading(value: number, threshold?: HouseThreshold): Level {
  if (!threshold) return "unknown";
  const minN = num(threshold.minNormal);
  const maxN = num(threshold.maxNormal);
  const minA = num(threshold.minAttention);
  const maxA = num(threshold.maxAttention);
  const inRange = (lo: number | null, hi: number | null) =>
    (lo === null || value >= lo) && (hi === null || value <= hi);
  if (inRange(minN, maxN)) return "normal";
  if (inRange(minA, maxA)) return "attention";
  return "critical";
}

/** Thước đo ngang: vùng nguy hiểm / chú ý / bình thường + kim chỉ thị trượt mượt theo giá trị đo. */
function ThresholdBar({
  value,
  threshold,
}: {
  value: number;
  threshold: HouseThreshold | undefined;
}) {
  const [barRef, inView] = useInViewOnce<HTMLDivElement>(0.2);
  const { reduced } = useMotionPreference();
  if (!threshold) return null;
  const lo = num(threshold.minCritical) ?? num(threshold.minAttention) ?? num(threshold.minNormal);
  const hi = num(threshold.maxCritical) ?? num(threshold.maxAttention) ?? num(threshold.maxNormal);
  if (lo === null || hi === null || hi <= lo) return null;
  const span = hi - lo;
  const pct = (v: number | null, fallback: number) =>
    v === null ? fallback : Math.min(100, Math.max(0, ((v - lo) / span) * 100));
  const aStart = pct(num(threshold.minAttention), 0);
  const aEnd = pct(num(threshold.maxAttention), 100);
  const nStart = pct(num(threshold.minNormal), aStart);
  const nEnd = pct(num(threshold.maxNormal), aEnd);
  const marker = pct(value, 50);
  const displayMarker = reduced || inView ? marker : 0;

  return (
    <div ref={barRef} className="mt-3">
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
        {aStart > 0 ? (
          <div
            className="absolute inset-y-0 left-0 bg-critical/70"
            style={{ width: `${aStart}%` }}
          />
        ) : null}
        {nStart > aStart ? (
          <div
            className="absolute inset-y-0 bg-warning/35"
            style={{ left: `${aStart}%`, width: `${nStart - aStart}%` }}
          />
        ) : null}
        <div
          className="absolute inset-y-0 bg-normal/65"
          style={{ left: `${nStart}%`, width: `${Math.max(0, nEnd - nStart)}%` }}
        />
        {aEnd > nEnd ? (
          <div
            className="absolute inset-y-0 bg-warning/35"
            style={{ left: `${nEnd}%`, width: `${aEnd - nEnd}%` }}
          />
        ) : null}
        {aEnd < 100 ? (
          <div
            className="absolute inset-y-0 bg-critical/70"
            style={{ left: `${aEnd}%`, width: `${100 - aEnd}%` }}
          />
        ) : null}
      </div>
      <div className="relative h-0">
        <span
          aria-hidden
          className={cn(
            "absolute -top-3 h-4 w-1 -translate-x-1/2 rounded-full bg-foreground shadow",
            !reduced && "transition-[left] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          )}
          style={{ left: `${displayMarker}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular">
        <span>{formatNumber(lo)}</span>
        <span>
          Chuẩn {threshold.minNormal ?? "—"} – {threshold.maxNormal ?? "—"}
        </span>
        <span>{formatNumber(hi)}</span>
      </div>
    </div>
  );
}

const METRIC_ORDER: Record<SensorReading["metric"], number> = {
  TEMPERATURE: 0,
  HUMIDITY: 1,
  NH3: 2,
  AIR_QUALITY: 3,
  CO2: 4,
  LIGHT_INTENSITY: 5,
};

const SENSOR_ICON: Record<SensorReading["metric"], LucideIcon> = {
  TEMPERATURE: Thermometer,
  HUMIDITY: Droplets,
  NH3: Wind,
  AIR_QUALITY: Wind,
  CO2: Activity,
  LIGHT_INTENSITY: Sun,
};

const SENSOR_TONE: Record<SensorReading["metric"], string> = {
  TEMPERATURE: "text-primary-text",
  HUMIDITY: "text-cold",
  NH3: "text-normal",
  AIR_QUALITY: "text-normal",
  CO2: "text-attention",
  LIGHT_INTENSITY: "text-primary-text",
};

function groupSensorsByZone(items: SensorReading[]): Array<{ zone: string; sensors: SensorReading[] }> {
  const byZone = new Map<string, SensorReading[]>();
  for (const sensor of items) {
    const zone = sensor.zoneId?.trim() || "Toàn chuồng";
    const list = byZone.get(zone) ?? [];
    list.push(sensor);
    byZone.set(zone, list);
  }
  return Array.from(byZone.entries())
    .sort(([a], [b]) => {
      if (a === "Toàn chuồng") return 1;
      if (b === "Toàn chuồng") return -1;
      return a.localeCompare(b, "vi");
    })
    .map(([zone, list]) => ({
      zone,
      sensors: [...list].sort(
        (x, y) =>
          (METRIC_ORDER[x.metric] ?? 99) - (METRIC_ORDER[y.metric] ?? 99) ||
          (x.deviceCode ?? "").localeCompare(y.deviceCode ?? ""),
      ),
    }));
}

export function IotMonitoringPage() {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();
  const [houses, setHouses] = useState<House[]>(() => (isDemo ? DEMO_HOUSES : []));
  const [houseId, setHouseId] = useState<string>(isDemo ? (DEMO_HOUSES[0]?.id ?? "") : "");
  const [sensors, setSensors] = useState<SensorReading[]>([]);
  const [thresholds, setThresholds] = useState<HouseThreshold[]>([]);
  const [trends, setTrends] = useState<EnvironmentMetricSummary[]>([]);
  const [historyMetric, setHistoryMetric] = useState<"ALL" | SensorMetric>("ALL");
  const [liveHistory, setLiveHistory] = useState<SensorReading[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchHouses({ page: 0, size: 100 })
      .then((list) => {
        if (cancelled) return;
        const scoped = isStaffOnly ? list.filter((house) => canAccessHouse(house.id)) : list;
        setHouses(scoped);
        setHouseId((current) =>
          scoped.some((h) => h.id === current) ? current : (scoped[0]?.id ?? ""),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Không tải được chuồng");
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isStaffOnly, canAccessHouse]);

  const queryKey = `${houseId}|${reloadKey}`;
  const loading =
    !isDemo && Boolean(houseId) && (loadedKey === null || !loadedKey.startsWith(`${houseId}|`));

  useAutoRefresh(() => setReloadKey((k) => k + 1), 5_000, !isDemo && Boolean(houseId));

  useEffect(() => {
    if (isDemo || !houseId) return;
    let cancelled = false;
    Promise.all([
      fetchLatestHouseSensors(houseId),
      fetchHouseThresholds(houseId).catch(() => [] as HouseThreshold[]),
      fetchEnvironmentReport(houseId, 24).catch(() => null),
    ])
      .then(([latest, th, env]) => {
        if (cancelled) return;
        setSensors(latest.sensors);
        setThresholds(th);
        setTrends(env?.metrics ?? []);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được telemetry chuồng");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(queryKey);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, houseId, queryKey]);

  useEffect(() => {
    if (isDemo || !houseId) return;
    let cancelled = false;
    fetchHouseSensorHistory(houseId, {
      ...(historyMetric !== "ALL" ? { metric: historyMetric } : {}),
      page: 0,
      size: 12,
    })
      .then((page) => {
        if (!cancelled) setLiveHistory(page.content);
      })
      .catch(() => {
        if (!cancelled) setLiveHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, houseId, historyMetric, reloadKey]);

  const demoDetail = useMemo(
    () => (isDemo && houseId ? buildDemoHouseDetail(houseId) : null),
    [isDemo, houseId],
  );
  const shownSensors = useMemo(
    () => (demoDetail ? demoDetail.latest.sensors : sensors),
    [demoDetail, sensors],
  );
  const groupedZones = useMemo(() => groupSensorsByZone(shownSensors), [shownSensors]);
  const shownThresholds = demoDetail ? demoDetail.thresholds : thresholds;
  const shownTrends = isDemo ? DEMO_ENVIRONMENT.metrics : trends;
  const shownHistory = useMemo(() => {
    if (!isDemo) return liveHistory;
    const allDemo = DEMO_ENVIRONMENT.metrics
      .flatMap((m) =>
        m.series.slice(-4).map((r) => ({
          ...r,
          houseId,
          deviceCode:
            shownSensors.find((s) => s.metric === r.metric)?.deviceCode ?? r.deviceCode ?? "ESP32",
        })),
      )
      .sort((a, b) => (b.measuredAt ?? "").localeCompare(a.measuredAt ?? ""));
    return historyMetric === "ALL"
      ? allDemo.slice(0, 10)
      : allDemo.filter((r) => r.metric === historyMetric).slice(0, 10);
  }, [isDemo, liveHistory, houseId, shownSensors, historyMetric]);

  const trendFor = (metric: SensorReading["metric"]) =>
    shownTrends.find((item) => item.metric === metric);

  const classifySensor = (sensor: SensorReading): Level => {
    const value = Number(sensor.value);
    const threshold = shownThresholds.find((t) => t.metric === sensor.metric);
    return Number.isFinite(value) ? classifyReading(value, threshold) : "unknown";
  };

  const levels = shownSensors.map(classifySensor);
  const worst: Level = levels.includes("critical")
    ? "critical"
    : levels.includes("attention")
      ? "attention"
      : levels.includes("normal")
        ? "normal"
        : "unknown";
  const latestAt = shownSensors
    .map((s) => s.measuredAt)
    .filter((v): v is string => Boolean(v))
    .sort()
    .at(-1);

  return (
    <div className="cine-page space-y-6">
      <div
        data-tour="iot-controls"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Giám sát IoT
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu (mô phỏng) — telemetry giả lập từ cảm biến chuồng."
              : "Telemetry mới nhất theo chuồng, đối chiếu ngưỡng cảnh báo và tình trạng thiết bị."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {houses.length > 0 && houses.length <= 6 ? (
            <SlidingTabs
              role="group"
              ariaLabel="Chọn chuồng giám sát"
              size="sm"
              value={houseId}
              onChange={setHouseId}
              items={houses.map((house) => ({ value: house.id, label: `Chuồng ${house.code}` }))}
            />
          ) : houses.length > 6 ? (
            <select
              aria-label="Chọn chuồng giám sát"
              className="h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              value={houseId}
              onChange={(e) => setHouseId(e.target.value)}
            >
              {houses.map((house) => (
                <option key={house.id} value={house.id}>
                  {house.name}
                </option>
              ))}
            </select>
          ) : null}
          <a
            href="#/control"
            className="glass-subtile inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-primary-text transition-colors hover:border-primary/45"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden />
            Điều khiển thiết bị
          </a>
          {!isDemo ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              disabled={loading || !houseId}
              onClick={() => setReloadKey((k) => k + 1)}
            >
              <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden />
              Làm mới
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          {error}
        </div>
      ) : null}

      {!houseId && !isDemo ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          Chưa có chuồng nào. Hãy tạo chuồng ở mục Trang trại & Chuồng trước.
        </Card>
      ) : loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Đang đọc telemetry…
        </div>
      ) : (
        <section
          data-tour="iot-sensors"
          className="space-y-3"
          aria-label="Telemetry mới nhất"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="size-4 text-primary-text" aria-hidden />
              <h2 className="text-base font-semibold text-foreground">Cảm biến mới nhất</h2>
              <StatusBadge tone={LEVEL_TONE[worst]}>Tổng thể: {LEVEL_LABEL[worst]}</StatusBadge>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Wifi className="size-3.5" aria-hidden />
              {latestAt ? `Cập nhật ${formatRelative(latestAt)}` : "Chưa nhận dữ liệu"}
            </span>
          </div>

          {shownSensors.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chuồng này chưa có dữ liệu cảm biến. Kiểm tra gateway và thiết bị IoT đã gửi
              telemetry.
            </Card>
          ) : (
            <div className="space-y-4">
              {groupedZones.map((group) => {
                const devices = Array.from(
                  new Set(group.sensors.map((s) => s.deviceCode).filter(Boolean)),
                );
                return (
                  <div key={group.zone} className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1.5">
                      <div className="flex items-center gap-2">
                        <StatusBadge tone="secondary">Khu vực: {group.zone}</StatusBadge>
                        {devices.length > 0 ? (
                          <span className="font-mono text-xs text-muted-foreground">
                            {devices.join(", ")}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {group.sensors.length} chỉ số
                      </span>
                    </div>
                    <div className="cine-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {group.sensors.map((sensor) => {
                        const value = Number(sensor.value);
                        const threshold = shownThresholds.find((t) => t.metric === sensor.metric);
                        const level = classifySensor(sensor);
                        const trend = trendFor(sensor.metric);
                        const SensorIcon = SENSOR_ICON[sensor.metric] ?? Gauge;
                        const iconTone = SENSOR_TONE[sensor.metric] ?? "text-primary-text";
                        return (
                          <Card key={sensor.id} className="cine-interactive p-5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-foreground">
                                <span className={cn("glass-medallion h-9 w-9 shrink-0", iconTone)}>
                                  <SensorIcon className="size-4" aria-hidden />
                                </span>
                                {METRIC_LABELS[sensor.metric]}
                              </span>
                              <StatusBadge tone={LEVEL_TONE[level]}>
                                {LEVEL_LABEL[level]}
                              </StatusBadge>
                            </div>
                            <div className="mt-2 flex items-end justify-between gap-2">
                              <div
                                className={cn(
                                  "font-mono text-3xl font-bold tabular",
                                  level === "critical"
                                    ? "text-critical"
                                    : level === "attention"
                                      ? "text-warning"
                                      : level === "normal"
                                        ? "text-normal"
                                        : "text-foreground",
                                )}
                              >
                                <SmoothNumber
                                  value={Number.isFinite(value) ? value : null}
                                  decimals={sensor.metric === "TEMPERATURE" ? 1 : 0}
                                />
                                <span className="ml-1 text-sm font-medium text-muted-foreground">
                                  {sensor.unit ?? METRIC_UNITS[sensor.metric]}
                                </span>
                              </div>
                              {trend ? (
                                <Sparkline
                                  key={`iot-spark-${houseId}-${sensor.metric}`}
                                  series={trend.series}
                                  label={`Xu hướng 24 giờ ${METRIC_LABELS[sensor.metric]}`}
                                />
                              ) : null}
                            </div>
                            {Number.isFinite(value) ? (
                              <ThresholdBar value={value} threshold={threshold} />
                            ) : null}
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                              <span className="truncate font-mono">{sensor.deviceCode ?? "—"}</span>
                              {sensor.qualityStatus ? (
                                <span className="inline-flex shrink-0 items-center gap-1.5">
                                  <span className="text-[11px]">Tín hiệu:</span>
                                  <StatusBadge tone={qualityTone(sensor.qualityStatus)}>
                                    {QUALITY_LABELS[sensor.qualityStatus]}
                                  </StatusBadge>
                                </span>
                              ) : null}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Lịch sử mẫu đo cảm biến từ endpoint /houses/{id}/sensors/history */}
      {houseId && !loading ? (
        <section
          data-tour="iot-history"
          className="space-y-3"
          aria-label="Lịch sử mẫu đo cảm biến"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="size-4 text-primary-text" aria-hidden />
              <h2 className="text-base font-semibold text-foreground">Lịch sử mẫu đo gần đây</h2>
            </div>
            <SlidingTabs
              role="group"
              ariaLabel="Lọc lịch sử theo chỉ số"
              size="sm"
              framed
              value={historyMetric}
              onChange={setHistoryMetric}
              items={[
                { value: "ALL" as const, label: "Tất cả" },
                { value: "TEMPERATURE" as const, label: "Nhiệt độ" },
                { value: "HUMIDITY" as const, label: "Độ ẩm" },
                { value: "NH3" as const, label: "Khí NH₃" },
              ]}
            />
          </div>

          {shownHistory.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted-foreground">
              Chưa có mẫu đo lịch sử trong nhóm chỉ số này.
            </Card>
          ) : (
            <div className="glass-surface overflow-x-auto rounded-2xl border">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-2.5">Thời điểm</th>
                    <th className="whitespace-nowrap px-4 py-2.5">Chỉ số</th>
                    <th className="whitespace-nowrap px-4 py-2.5">Giá trị</th>
                    <th className="hidden whitespace-nowrap px-4 py-2.5 sm:table-cell">Thiết bị</th>
                    <th className="whitespace-nowrap px-4 py-2.5">Tín hiệu</th>
                  </tr>
                </thead>
                <tbody className="cine-rows divide-y divide-border/70">
                  {shownHistory.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-secondary/35">
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-muted-foreground tabular">
                        {formatDate(item.measuredAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-foreground">
                        {METRIC_LABELS[item.metric]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-foreground tabular">
                        {formatNumber(item.value, item.unit ?? METRIC_UNITS[item.metric])}
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-2.5 font-mono text-xs text-muted-foreground sm:table-cell">
                        {item.deviceCode ?? "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {item.qualityStatus ? (
                          <StatusBadge tone={qualityTone(item.qualityStatus)}>
                            {QUALITY_LABELS[item.qualityStatus]}
                          </StatusBadge>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <DevicesPage embedded />
    </div>
  );
}
