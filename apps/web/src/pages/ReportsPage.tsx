import { useEffect, useMemo, useState } from "react";
import { BarChart3, Bird, RefreshCw } from "lucide-react";
import {
  DEMO_ENVIRONMENT,
  DEMO_FLOCK_REPORT,
  DEMO_FLOCKS,
  fetchActiveFlocks,
  fetchEnvironmentReport,
  fetchFlockReport,
  fetchHouses,
} from "../api/reports";
import { METRIC_LABELS, METRIC_UNITS } from "../api/labels";
import type { Flock, FlockReport, House, HouseEnvironmentReport, SensorReading } from "../api/types";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { useAuth } from "../auth/AuthContext";
import { formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

type ReportTab = "environment" | "flock";

const RANGES: Array<{ hours: number; label: string }> = [
  { hours: 24, label: "24 giờ" },
  { hours: 168, label: "7 ngày" },
  { hours: 720, label: "30 ngày" },
];

const STAGE_LABELS = {
  BROODING: "Úm",
  GROWING: "Sinh trưởng",
  FINISHING: "Vỗ béo",
} as const;

function sparklinePoints(series: SensorReading[], width = 140, height = 36): string {
  const values = series
    .map((point) => Number(point.value))
    .filter((value) => Number.isFinite(value));
  if (values.length < 2) {
    return "";
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - ((value - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function Sparkline({ series }: { series: SensorReading[] }) {
  const points = sparklinePoints(series);
  if (!points) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  return (
    <svg viewBox="0 0 140 36" className="h-9 w-36" role="img" aria-label="Xu hướng theo thời gian">
      <polyline
        points={points}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ReportsPage() {
  const { token } = useAuth();
  const isDemo = token === "demo";

  const [tab, setTab] = useState<ReportTab>("environment");
  const [houses, setHouses] = useState<House[]>(isDemo ? [DEMO_ENVIRONMENT.house] : []);
  const [houseId, setHouseId] = useState(isDemo ? DEMO_ENVIRONMENT.house.id : "");
  const [hours, setHours] = useState(24);
  const [flocks, setFlocks] = useState<Flock[]>(isDemo ? DEMO_FLOCKS : []);
  const [flockId, setFlockId] = useState(isDemo ? (DEMO_FLOCKS[0]?.id ?? "") : "");
  const [environment, setEnvironment] = useState<HouseEnvironmentReport | null>(
    isDemo ? DEMO_ENVIRONMENT : null,
  );
  const [flockReport, setFlockReport] = useState<FlockReport | null>(
    isDemo ? DEMO_FLOCK_REPORT : null,
  );
  const [loadedKey, setLoadedKey] = useState<string | null>(isDemo ? "demo" : null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const queryKey =
    tab === "environment" ? `env|${houseId}|${hours}|${reloadKey}` : `flock|${flockId}|${reloadKey}`;
  const loading = !isDemo && loadedKey !== queryKey;

  useEffect(() => {
    if (isDemo) {
      return;
    }
    Promise.all([fetchHouses(), fetchActiveFlocks()])
      .then(([housePage, flockPage]) => {
        setHouses(housePage.content);
        setFlocks(flockPage.content);
        setHouseId((current) => current || housePage.content[0]?.id || "");
        setFlockId((current) => current || flockPage.content[0]?.id || "");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Không tải được danh sách chuồng/đàn");
      });
  }, [isDemo]);

  useEffect(() => {
    if (isDemo || !houseId || tab !== "environment") {
      return;
    }
    let cancelled = false;
    fetchEnvironmentReport(houseId, hours)
      .then((report) => {
        if (!cancelled) {
          setEnvironment(report);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được báo cáo môi trường");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(`env|${houseId}|${hours}|${reloadKey}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, houseId, hours, tab, reloadKey]);

  useEffect(() => {
    if (isDemo || !flockId || tab !== "flock") {
      return;
    }
    let cancelled = false;
    fetchFlockReport(flockId)
      .then((report) => {
        if (!cancelled) {
          setFlockReport(report);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được báo cáo đàn");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(`flock|${flockId}|${reloadKey}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, flockId, tab, reloadKey]);

  const demoEnvironment = useMemo(
    () => (isDemo && environment ? { ...environment, house: { ...environment.house, id: houseId || environment.house.id } } : null),
    [isDemo, environment, houseId],
  );

  const houseOptions = houses.length > 0 ? houses : isDemo ? [DEMO_ENVIRONMENT.house] : [];
  const flockOptions = flocks.length > 0 ? flocks : isDemo ? DEMO_FLOCKS : [];

  const reload = () => {
    if (isDemo) {
      setEnvironment(DEMO_ENVIRONMENT);
      setFlockReport(DEMO_FLOCK_REPORT);
      return;
    }
    setReloadKey((key) => key + 1);
  };

  const shownEnvironment = isDemo ? demoEnvironment : environment;

  return (
    <div className="space-y-4">
      <div className="reveal-block flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">Báo cáo</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu — không kết nối backend."
              : "Tổng hợp môi trường chuồng và hiệu suất đàn theo khoảng thời gian đã chọn."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden />
          Làm mới
        </Button>
      </div>

      <div className="flex gap-1.5" role="tablist" aria-label="Loại báo cáo">
        {[
          { value: "environment" as const, label: "Môi trường chuồng", icon: BarChart3 },
          { value: "flock" as const, label: "Hiệu suất đàn", icon: Bird },
        ].map((option) => {
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={tab === option.value}
              onClick={() => setTab(option.value)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                tab === option.value
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {option.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-critical/40 bg-critical/10 px-3 py-2 text-sm text-critical"
        >
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={reload}>
            Thử lại
          </Button>
        </div>
      ) : null}

      {tab === "environment" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Chuồng
              <select
                value={houseId}
                onChange={(event) => setHouseId(event.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
              >
                {houseOptions.map((house) => (
                  <option key={house.id} value={house.id}>
                    Chuồng {house.code}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-1.5" role="group" aria-label="Khoảng thời gian">
              {RANGES.map((range) => (
                <button
                  key={range.hours}
                  type="button"
                  aria-pressed={hours === range.hours}
                  onClick={() => setHours(range.hours)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                    hours === range.hours
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                  )}
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tổng hợp số liệu…
            </div>
          ) : !shownEnvironment || shownEnvironment.metrics.length === 0 ? (
            <div className="rounded-md border border-border bg-card p-8 text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Chưa có mẫu đo trong khoảng này
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Thử chọn khoảng 7 hoặc 30 ngày, hoặc kiểm tra cảm biến của chuồng đang bật.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border bg-card">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Chỉ số</th>
                    <th className="px-4 py-3">Mới nhất</th>
                    <th className="px-4 py-3">Trung bình</th>
                    <th className="px-4 py-3">Thấp – cao</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Số mẫu</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Xu hướng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {shownEnvironment.metrics.map((metric) => {
                    const unit = metric.unit ?? METRIC_UNITS[metric.metric];
                    return (
                      <tr key={metric.metric} className="transition-colors duration-150 hover:bg-secondary/40">
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {METRIC_LABELS[metric.metric] ?? metric.metric}
                        </td>
                        <td className="px-4 py-3 font-mono text-sm">{formatNumber(metric.latestValue, unit)}</td>
                        <td className="px-4 py-3 font-mono text-sm">{formatNumber(metric.avgValue, unit)}</td>
                        <td className="px-4 py-3 font-mono text-sm text-muted-foreground">
                          {formatNumber(metric.minValue)} – {formatNumber(metric.maxValue)}
                        </td>
                        <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                          {metric.sampleCount}
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">
                          <Sparkline series={metric.series} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {shownEnvironment ? (
            <p className="text-xs text-muted-foreground">
              Nguồn: /reports/houses/…/environment ·{" "}
              {shownEnvironment.metrics.reduce((sum, metric) => sum + metric.sampleCount, 0)} mẫu đo.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Đàn
              <select
                value={flockId}
                onChange={(event) => setFlockId(event.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
              >
                {flockOptions.map((flock) => (
                  <option key={flock.id} value={flock.id}>
                    {flock.code}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tổng hợp hiệu suất…
            </div>
          ) : !flockReport ? (
            <div className="rounded-md border border-border bg-card p-8 text-center">
              <Bird className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">Chưa có đàn đang nuôi</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tạo đàn mới trong Chuồng trại để bắt đầu theo dõi hiệu suất.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{flockReport.flock.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {flockReport.flock.breedType ?? "Không rõ giống"} ·{" "}
                      {flockReport.flock.ageInDays} ngày ·{" "}
                      {STAGE_LABELS[flockReport.flock.developmentStage]}
                    </p>
                  </div>
                  <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    {flockReport.flock.currentCount.toLocaleString("vi-VN")} con
                  </span>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Tỷ lệ sống",
                    value: formatNumber(flockReport.summary.survivalRatePercent, "%"),
                  },
                  {
                    label: "Tổng thức ăn",
                    value: formatNumber(flockReport.summary.totalFeedKg, "kg"),
                  },
                  {
                    label: "Tổng nước uống",
                    value: formatNumber(flockReport.summary.totalWaterL, "L"),
                  },
                  {
                    label: "Chết / loại",
                    value: `${flockReport.summary.totalMortalityCount} / ${flockReport.summary.totalCulledCount}`,
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-md border border-border bg-card p-4">
                    <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{item.value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Nguồn: /reports/flocks · tổng hợp từ nhật ký đàn,
                thức ăn, nước uống và sự kiện.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
