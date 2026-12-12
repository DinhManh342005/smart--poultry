import { useEffect, useMemo, useState } from "react";
import { BarChart3, Bird, RefreshCw, SlidersHorizontal } from "lucide-react";
import {
  DEMO_CONTROL_HISTORY,
  DEMO_ENVIRONMENT,
  DEMO_FLOCK_REPORT,
  DEMO_FLOCKS,
  fetchActiveFlocks,
  fetchControlHistory,
  fetchEnvironmentReport,
  fetchFlockReport,
  fetchHouses,
} from "../api/reports";
import { DEMO_DEVICES, DEMO_HOUSE_NAMES, fetchDevices } from "../api/devices";
import {
  COMMAND_SOURCE_LABELS,
  COMMAND_STATUS_LABELS,
  COMMAND_TYPE_LABELS,
  CONTROL_TRIGGER_LABELS,
  METRIC_LABELS,
  METRIC_UNITS,
} from "../api/labels";
import { commandStatusTone } from "../components/badges";
import { StatusBadge } from "../components/StatusBadge";
import type {
  ControlDecision,
  ControlHistoryReport,
  Device,
  Flock,
  FlockReport,
  House,
  HouseEnvironmentReport,
} from "../api/types";
import { Sparkline } from "../components/Sparkline";
import { CountUpValue } from "../components/MotionPrimitives";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { useAuth } from "../auth/AuthContext";
import { formatDate, formatNumber } from "../lib/format";
import { cn } from "../lib/utils";

type ReportTab = "environment" | "flock" | "control";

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

function stateSummary(state?: Record<string, unknown>): string {
  if (!state || Object.keys(state).length === 0) {
    return "—";
  }
  return Object.entries(state)
    .slice(0, 2)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(" · ");
}

function decisionTone(decision: ControlDecision): "normal" | "secondary" {
  return decision.executed ? "normal" : "secondary";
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
  const [controlHouseId, setControlHouseId] = useState("");
  const [controlHistory, setControlHistory] = useState<ControlHistoryReport | null>(
    isDemo ? DEMO_CONTROL_HISTORY : null,
  );
  const [deviceNames, setDeviceNames] = useState<Record<string, string>>(
    isDemo ? Object.fromEntries(DEMO_DEVICES.map((device) => [device.id, device.deviceCode])) : {},
  );

  const queryKey =
    tab === "environment"
      ? `env|${houseId}|${hours}|${reloadKey}`
      : tab === "control"
        ? `control|${controlHouseId}|${reloadKey}`
        : `flock|${flockId}|${reloadKey}`;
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

  useEffect(() => {
    if (isDemo || tab !== "control") {
      return;
    }
    let cancelled = false;
    Promise.all([
      fetchControlHistory(controlHouseId || undefined),
      fetchDevices().catch(() => [] as Device[]),
    ])
      .then(([report, devices]) => {
        if (!cancelled) {
          setControlHistory(report);
          setDeviceNames(Object.fromEntries(devices.map((device) => [device.id, device.deviceCode])));
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được lịch sử điều khiển");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadedKey(`control|${controlHouseId}|${reloadKey}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, tab, controlHouseId, reloadKey]);

  const demoEnvironment = useMemo(
    () => (isDemo && environment ? { ...environment, house: { ...environment.house, id: houseId || environment.house.id } } : null),
    [isDemo, environment, houseId],
  );

  const houseOptions = houses.length > 0 ? houses : isDemo ? [DEMO_ENVIRONMENT.house] : [];
  const flockOptions = flocks.length > 0 ? flocks : isDemo ? DEMO_FLOCKS : [];
  const controlHouseOptions = isDemo
    ? Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({ id, name }))
    : houseOptions;

  const reload = () => {
    if (isDemo) {
      setEnvironment(DEMO_ENVIRONMENT);
      setFlockReport(DEMO_FLOCK_REPORT);
      setControlHistory(DEMO_CONTROL_HISTORY);
      return;
    }
    setReloadKey((key) => key + 1);
  };

  const shownEnvironment = isDemo ? demoEnvironment : environment;

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">Báo cáo</h1>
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
          { value: "control" as const, label: "Lịch sử điều khiển", icon: SlidersHorizontal },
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
                  ? "border-primary/60 bg-primary/15 text-primary-text"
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
        <div key={`env-${houseId}-${hours}`} className="cine-panel space-y-4">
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
                      ? "border-primary/60 bg-primary/15 text-primary-text"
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
                <tbody className="cine-rows divide-y divide-border">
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
      ) : tab === "control" ? (
        <div key={`ctrl-${controlHouseId}`} className="cine-panel space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Chuồng
              <select
                value={controlHouseId}
                onChange={(event) => setControlHouseId(event.target.value)}
                className="rounded-md border border-border bg-background px-2 py-1.5 text-xs text-foreground"
              >
                <option value="">Tất cả</option>
                {controlHouseOptions.map((house) => (
                  <option key={house.id} value={house.id}>
                    {house.name}
                  </option>
                ))}
              </select>
            </label>
            {controlHistory ? (
              <span className="text-xs text-muted-foreground">
                {controlHistory.commands.totalElements} lệnh · {controlHistory.decisions.length} quyết định tự động
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải lịch sử điều khiển…
            </div>
          ) : !controlHistory || controlHistory.commands.content.length === 0 ? (
            <div className="rounded-md border border-border bg-card p-8 text-center">
              <SlidersHorizontal className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">Chưa có lệnh điều khiển nào</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Lệnh bật/tắt quạt, đèn, máy bơm sẽ xuất hiện ở đây kèm trạng thái xác nhận của thiết bị.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="hidden overflow-x-auto rounded-md border border-border bg-card sm:block">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Thời điểm</th>
                      <th className="px-4 py-3">Thiết bị</th>
                      <th className="px-4 py-3">Lệnh</th>
                      <th className="hidden px-4 py-3 sm:table-cell">Chế độ</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="hidden px-4 py-3 md:table-cell">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="cine-rows divide-y divide-border">
                    {controlHistory.commands.content.map((command) => (
                      <tr key={command.commandId} className="transition-colors duration-150 hover:bg-secondary/40">
                        <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(command.issuedAt)}</td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {deviceNames[command.deviceId] ?? `${command.deviceId.slice(0, 8)}…`}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">
                            {COMMAND_TYPE_LABELS[command.commandType]}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {stateSummary(command.desiredState)}
                          </span>
                        </td>
                        <td className="hidden px-4 py-3 text-xs sm:table-cell">
                          {COMMAND_SOURCE_LABELS[command.sourceMode]}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge tone={commandStatusTone(command.status)}>
                            {COMMAND_STATUS_LABELS[command.status]}
                          </StatusBadge>
                        </td>
                        <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                          {command.failureReason ??
                            (command.acknowledgedAt ? `Xác nhận ${formatDate(command.acknowledgedAt)}` : "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="cine-stagger space-y-2 sm:hidden">
                {controlHistory.commands.content.map((command) => (
                  <div key={command.commandId} className="cine-interactive rounded-md border border-border bg-card p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {COMMAND_TYPE_LABELS[command.commandType]}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {deviceNames[command.deviceId] ?? `${command.deviceId.slice(0, 8)}…`}
                        </p>
                      </div>
                      <StatusBadge tone={commandStatusTone(command.status)}>
                        {COMMAND_STATUS_LABELS[command.status]}
                      </StatusBadge>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {stateSummary(command.desiredState)} · {COMMAND_SOURCE_LABELS[command.sourceMode]}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{formatDate(command.issuedAt)}</p>
                    {command.failureReason ? (
                      <p className="mt-1 text-xs text-critical">{command.failureReason}</p>
                    ) : null}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Nguồn: /reports/control-history · lệnh và quyết định điều khiển gần nhất.
              </p>

              <section aria-labelledby="control-decisions-title" className="space-y-2">
                <h3 id="control-decisions-title" className="text-sm font-bold text-foreground">
                  Quyết định tự động
                </h3>
                {controlHistory.decisions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Chưa có quyết định tự động nào. Quyết định từ ngưỡng hoặc AI sẽ hiện ở đây kèm lệnh đã thực thi.
                  </p>
                ) : (
                  <div className="cine-stagger grid gap-3 sm:grid-cols-2">
                    {controlHistory.decisions.map((decision) => (
                      <div key={decision.id} className="cine-interactive rounded-md border border-border bg-card p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {CONTROL_TRIGGER_LABELS[decision.triggerType]}
                          </p>
                          <StatusBadge tone={decisionTone(decision)}>
                            {decision.executed ? "Đã thực thi" : "Chưa thực thi"}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {COMMAND_SOURCE_LABELS[decision.mode]} · {formatDate(decision.createdAt)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {isDemo
                            ? DEMO_HOUSE_NAMES[decision.houseId] ?? decision.houseId
                            : houseOptions.find((house) => house.id === decision.houseId)?.name ?? decision.houseId}
                          {decision.commandId ? ` · lệnh ${decision.commandId.slice(0, 8)}…` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      ) : (
        <div key={`flock-${flockId}`} className="cine-panel space-y-4">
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
              <div className="cine-sheen rounded-md border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{flockReport.flock.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {flockReport.flock.breedType ?? "Không rõ giống"} ·{" "}
                      {flockReport.flock.ageInDays} ngày ·{" "}
                      {STAGE_LABELS[flockReport.flock.developmentStage]}
                    </p>
                  </div>
                  <span className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-text">
                    {flockReport.flock.currentCount.toLocaleString("vi-VN")} con
                  </span>
                </div>
              </div>
              <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="cine-interactive rounded-md border border-border bg-card p-4">
                  <p className="text-xs font-medium text-muted-foreground">Tỷ lệ sống</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    <CountUpValue
                      key={`surv-${flockReport.flock.id}`}
                      value={
                        flockReport.summary.survivalRatePercent !== undefined
                          ? Number(flockReport.summary.survivalRatePercent)
                          : null
                      }
                      decimals={1}
                      unit="%"
                    />
                  </p>
                </div>
                <div className="cine-interactive rounded-md border border-border bg-card p-4">
                  <p className="text-xs font-medium text-muted-foreground">Tổng thức ăn</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    <CountUpValue
                      key={`feed-${flockReport.flock.id}`}
                      value={
                        flockReport.summary.totalFeedKg !== undefined
                          ? Number(flockReport.summary.totalFeedKg)
                          : null
                      }
                      decimals={1}
                      unit="kg"
                    />
                  </p>
                </div>
                <div className="cine-interactive rounded-md border border-border bg-card p-4">
                  <p className="text-xs font-medium text-muted-foreground">Tổng nước uống</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    <CountUpValue
                      key={`water-${flockReport.flock.id}`}
                      value={
                        flockReport.summary.totalWaterL !== undefined
                          ? Number(flockReport.summary.totalWaterL)
                          : null
                      }
                      decimals={1}
                      unit="L"
                    />
                  </p>
                </div>
                <div className="cine-interactive rounded-md border border-border bg-card p-4">
                  <p className="text-xs font-medium text-muted-foreground">Chết / loại</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {flockReport.summary.totalMortalityCount} / {flockReport.summary.totalCulledCount}
                  </p>
                </div>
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
