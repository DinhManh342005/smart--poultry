import { useEffect, useMemo, useState } from "react";
import { BarChart3, Bird, CalendarDays, Download, RefreshCw, SlidersHorizontal, Syringe } from "lucide-react";
import {
  buildCsvContent,
  DEMO_CONTROL_HISTORY,
  DEMO_ENVIRONMENT,
  DEMO_FLOCK_REPORT,
  DEMO_FLOCKS,
  fetchActiveFlocks,
  fetchControlHistory,
  fetchEnvironmentReport,
  fetchFlockReport,
  fetchHouses,
  triggerCsvDownload,
} from "../api/reports";
import { survivalRatePercent } from "../api/flocks";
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
import { CountUpValue, SmoothNumber } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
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

const selectClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-xs text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

const STATE_KEY_LABELS: Record<string, string> = {
  power: "Nguồn",
  speed: "Tốc độ",
  speedPercent: "Tốc độ",
  targetC: "Mục tiêu",
};

function formatStateValue(key: string, value: unknown): string {
  if (value === "ON") return "Bật";
  if (value === "OFF") return "Tắt";
  if (typeof value === "number") {
    if (key === "speed" || key === "speedPercent") return `${value}%`;
    if (key === "targetC") return `${value}°C`;
  }
  return String(value);
}

function stateSummary(state?: Record<string, unknown>): string {
  if (!state || Object.keys(state).length === 0) {
    return "—";
  }
  return Object.entries(state)
    .slice(0, 2)
    .map(([key, value]) => `${STATE_KEY_LABELS[key] ?? key}: ${formatStateValue(key, value)}`)
    .join(" · ");
}

function decisionTone(decision: ControlDecision): "normal" | "secondary" {
  return decision.executed ? "normal" : "secondary";
}

export function ReportsPage() {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();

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
        const scopedHouses = isStaffOnly
          ? housePage.content.filter((h) => canAccessHouse(h.id))
          : housePage.content;
        const scopedFlocks = isStaffOnly
          ? flockPage.content.filter((f) => canAccessHouse(f.houseId))
          : flockPage.content;
        setHouses(scopedHouses);
        setFlocks(scopedFlocks);
        setHouseId((current) =>
          scopedHouses.some((h) => h.id === current) ? current : (scopedHouses[0]?.id ?? ""),
        );
        setFlockId((current) =>
          scopedFlocks.some((f) => f.id === current) ? current : (scopedFlocks[0]?.id ?? ""),
        );
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Không tải được danh sách chuồng/đàn");
      });
  }, [isDemo, isStaffOnly, canAccessHouse]);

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
          setDeviceNames(
            Object.fromEntries(devices.map((device) => [device.id, device.deviceCode])),
          );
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
    () =>
      isDemo && environment
        ? { ...environment, house: { ...environment.house, id: houseId || environment.house.id } }
        : null,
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

  const handleExportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (tab === "environment" && shownEnvironment) {
      const csv = buildCsvContent(
        ["Chuồng", "Chỉ số", "Đơn vị", "Mới nhất", "Trung bình", "Thấp nhất", "Cao nhất", "Số mẫu"],
        shownEnvironment.metrics.map((m) => [
          shownEnvironment.house.code,
          METRIC_LABELS[m.metric] ?? m.metric,
          m.unit ?? METRIC_UNITS[m.metric],
          m.latestValue ?? "",
          m.avgValue ?? "",
          m.minValue ?? "",
          m.maxValue ?? "",
          m.sampleCount,
        ]),
      );
      triggerCsvDownload(`smart-poultry-moi-truong-${stamp}.csv`, csv);
      return;
    }
    if (tab === "flock") {
      const csv = buildCsvContent(
        [
          "Mã đàn",
          "Giống",
          "Tuổi (ngày)",
          "Giai đoạn",
          "Số con hiện tại",
          "Số con ban đầu",
          "Tỷ lệ sống (%)",
        ],
        flockOptions.map((f) => {
          const rate = survivalRatePercent(f);
          return [
            f.code,
            f.breedType ?? "",
            f.ageInDays,
            STAGE_LABELS[f.developmentStage],
            f.currentCount,
            f.initialCount,
            rate !== null ? rate.toFixed(1) : "",
          ];
        }),
      );
      triggerCsvDownload(`smart-poultry-hieu-suat-dan-${stamp}.csv`, csv);
      return;
    }
    if (tab === "control" && controlHistory) {
      const csv = buildCsvContent(
        ["Thời điểm", "Thiết bị", "Loại lệnh", "Tham số", "Nguồn lệnh", "Trạng thái"],
        controlHistory.commands.content.map((cmd) => [
          cmd.issuedAt ?? "",
          deviceNames[cmd.deviceId] ?? cmd.deviceId,
          COMMAND_TYPE_LABELS[cmd.commandType],
          stateSummary(cmd.desiredState),
          COMMAND_SOURCE_LABELS[cmd.sourceMode],
          COMMAND_STATUS_LABELS[cmd.status],
        ]),
      );
      triggerCsvDownload(`smart-poultry-lich-su-dieu-khien-${stamp}.csv`, csv);
    }
  };

  return (
    <div className="cine-page space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            Thống kê & Báo cáo
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem dữ liệu mẫu — hỗ trợ so sánh hiệu suất đa đàn và xuất báo cáo CSV."
              : "Tổng hợp môi trường chuồng, so sánh hiệu suất đàn và xuất báo cáo CSV."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={loading}>
            <Download className="h-4 w-4" aria-hidden />
            Xuất CSV
          </Button>
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} aria-hidden />
            Làm mới
          </Button>
        </div>
      </div>

      <SlidingTabs
        ariaLabel="Loại báo cáo"
        value={tab}
        onChange={setTab}
        items={[
          { value: "environment" as const, label: "Môi trường chuồng", icon: BarChart3 },
          { value: "flock" as const, label: "Hiệu suất đàn", icon: Bird },
          { value: "control" as const, label: "Lịch sử điều khiển", icon: SlidersHorizontal },
        ]}
      />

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
        <div key={`env-${houseId}-${hours}`} className="space-y-4">
          <div className="cine-panel glass-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span>Chuồng</span>
                <select
                  value={houseId}
                  onChange={(event) => setHouseId(event.target.value)}
                  className={selectClass}
                >
                  {houseOptions.map((house) => (
                    <option key={house.id} value={house.id}>
                      Chuồng {house.code}
                    </option>
                  ))}
                </select>
              </label>
              <SlidingTabs
                role="group"
                ariaLabel="Khoảng thời gian"
                value={String(hours)}
                onChange={(next) => setHours(Number(next))}
                items={RANGES.map((range) => ({
                  value: String(range.hours),
                  label: range.label,
                }))}
              />
            </div>
            {shownEnvironment ? (
              <span className="text-xs text-muted-foreground tabular">
                {shownEnvironment.metrics.reduce((sum, metric) => sum + metric.sampleCount, 0)} mẫu
                đo tổng hợp
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tổng hợp số liệu…
            </div>
          ) : !shownEnvironment || shownEnvironment.metrics.length === 0 ? (
            <div className="glass-surface rounded-2xl border p-8 text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Chưa có mẫu đo trong khoảng này
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Thử chọn khoảng 7 hoặc 30 ngày, hoặc kiểm tra cảm biến của chuồng đang bật.
              </p>
            </div>
          ) : (
            <div className="glass-surface overflow-x-auto rounded-2xl border">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Chỉ số</th>
                    <th className="whitespace-nowrap px-4 py-3">Mới nhất</th>
                    <th className="whitespace-nowrap px-4 py-3">Trung bình</th>
                    <th className="whitespace-nowrap px-4 py-3">Thấp – cao</th>
                    <th className="hidden whitespace-nowrap px-4 py-3 sm:table-cell">Số mẫu</th>
                    <th className="hidden whitespace-nowrap px-4 py-3 sm:table-cell">Xu hướng</th>
                  </tr>
                </thead>
                <tbody className="cine-rows divide-y divide-border">
                  {shownEnvironment.metrics.map((metric) => {
                    const unit = metric.unit ?? METRIC_UNITS[metric.metric];
                    return (
                      <tr
                        key={metric.metric}
                        className="transition-colors duration-150 hover:bg-secondary/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-foreground">
                          {METRIC_LABELS[metric.metric] ?? metric.metric}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-sm tabular">
                          <SmoothNumber
                            value={
                              metric.latestValue !== null && metric.latestValue !== undefined
                                ? Number(metric.latestValue)
                                : null
                            }
                            decimals={metric.metric === "TEMPERATURE" ? 1 : 0}
                            suffix={unit ? ` ${unit}` : ""}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-sm tabular">
                          <SmoothNumber
                            value={
                              metric.avgValue !== null && metric.avgValue !== undefined
                                ? Number(metric.avgValue)
                                : null
                            }
                            decimals={metric.metric === "TEMPERATURE" ? 1 : 0}
                            suffix={unit ? ` ${unit}` : ""}
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-sm text-muted-foreground tabular">
                          {formatNumber(metric.minValue)} – {formatNumber(metric.maxValue)}
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-muted-foreground tabular sm:table-cell">
                          <SmoothNumber value={metric.sampleCount} />
                        </td>
                        <td className="hidden px-4 py-3 sm:table-cell">
                          <Sparkline
                            key={`rep-spark-${houseId}-${hours}-${metric.metric}`}
                            series={metric.series}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {shownEnvironment ? (
            <p className="text-xs text-muted-foreground tabular">
              Tổng hợp dữ liệu cảm biến chuồng {shownEnvironment.house.code} ·{" "}
              {shownEnvironment.metrics.reduce((sum, metric) => sum + metric.sampleCount, 0)} mẫu
              đo.
            </p>
          ) : null}
        </div>
      ) : tab === "control" ? (
        <div key={`ctrl-${controlHouseId}`} className="space-y-4">
          <div className="cine-panel glass-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span>Chuồng</span>
              <select
                value={controlHouseId}
                onChange={(event) => setControlHouseId(event.target.value)}
                className={selectClass}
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
              <span className="text-xs text-muted-foreground tabular">
                {controlHistory.commands.totalElements} lệnh · {controlHistory.decisions.length}{" "}
                quyết định tự động
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tải lịch sử điều khiển…
            </div>
          ) : !controlHistory || controlHistory.commands.content.length === 0 ? (
            <div className="glass-surface rounded-2xl border p-8 text-center">
              <SlidersHorizontal className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">
                Chưa có lệnh điều khiển nào
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Lệnh bật/tắt quạt, đèn, máy bơm sẽ xuất hiện ở đây kèm trạng thái xác nhận của thiết
                bị.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="glass-surface hidden overflow-x-auto rounded-2xl border sm:block">
                <table className="w-full text-sm">
                  <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Thời điểm</th>
                      <th className="whitespace-nowrap px-4 py-3">Thiết bị</th>
                      <th className="whitespace-nowrap px-4 py-3">Lệnh</th>
                      <th className="hidden whitespace-nowrap px-4 py-3 sm:table-cell">Chế độ</th>
                      <th className="whitespace-nowrap px-4 py-3">Trạng thái</th>
                      <th className="hidden whitespace-nowrap px-4 py-3 md:table-cell">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="cine-rows divide-y divide-border">
                    {controlHistory.commands.content.map((command) => (
                      <tr
                        key={command.commandId}
                        className="transition-colors duration-150 hover:bg-secondary/40"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground tabular">
                          {formatDate(command.issuedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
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
                        <td className="hidden whitespace-nowrap px-4 py-3 text-xs sm:table-cell">
                          {COMMAND_SOURCE_LABELS[command.sourceMode]}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <StatusBadge tone={commandStatusTone(command.status)}>
                            {COMMAND_STATUS_LABELS[command.status]}
                          </StatusBadge>
                        </td>
                        <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                          {command.failureReason ??
                            (command.acknowledgedAt
                              ? `Xác nhận ${formatDate(command.acknowledgedAt)}`
                              : "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="cine-stagger space-y-2 sm:hidden">
                {controlHistory.commands.content.map((command) => (
                  <div
                    key={command.commandId}
                    className="cine-interactive glass-surface rounded-2xl border p-3.5"
                  >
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
                      {stateSummary(command.desiredState)} ·{" "}
                      {COMMAND_SOURCE_LABELS[command.sourceMode]}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(command.issuedAt)}
                    </p>
                    {command.failureReason ? (
                      <p className="mt-1 text-xs text-critical">{command.failureReason}</p>
                    ) : null}
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Tổng hợp lịch sử lệnh chấp hành và quyết định điều khiển gần nhất.
              </p>

              <section aria-labelledby="control-decisions-title" className="space-y-2">
                <h3 id="control-decisions-title" className="text-sm font-bold text-foreground">
                  Quyết định tự động
                </h3>
                {controlHistory.decisions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Chưa có quyết định tự động nào. Quyết định từ ngưỡng hoặc AI sẽ hiện ở đây kèm
                    lệnh đã thực thi.
                  </p>
                ) : (
                  <div className="cine-stagger grid gap-3 sm:grid-cols-2">
                    {controlHistory.decisions.map((decision) => (
                      <div
                        key={decision.id}
                        className="cine-interactive glass-surface rounded-2xl border p-4"
                      >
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
                            ? (DEMO_HOUSE_NAMES[decision.houseId] ?? decision.houseId)
                            : (houseOptions.find((house) => house.id === decision.houseId)?.name ??
                              decision.houseId)}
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
          <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span>Đàn</span>
              <select
                value={flockId}
                onChange={(event) => setFlockId(event.target.value)}
                className={selectClass}
              >
                {flockOptions.map((flock) => (
                  <option key={flock.id} value={flock.id}>
                    {flock.code}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-xs text-muted-foreground tabular">
              {flockOptions.length} đàn đang theo dõi
            </span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner />
              Đang tổng hợp hiệu suất…
            </div>
          ) : !flockReport ? (
            <div className="glass-surface rounded-2xl border p-8 text-center">
              <Bird className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">Chưa có đàn đang nuôi</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Tạo đàn mới trong Chuồng trại để bắt đầu theo dõi hiệu suất.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="cine-sheen glass-surface rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{flockReport.flock.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {flockReport.flock.breedType ?? "Không rõ giống"} ·{" "}
                      {flockReport.flock.ageInDays} ngày ·{" "}
                      {STAGE_LABELS[flockReport.flock.developmentStage]}
                    </p>
                  </div>
                  <span className="whitespace-nowrap rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-text tabular">
                    {flockReport.flock.currentCount.toLocaleString("vi-VN")} con
                  </span>
                </div>
              </div>
              <div className="cine-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="cine-interactive glass-surface rounded-2xl border p-4">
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
                <div className="cine-interactive glass-surface rounded-2xl border p-4">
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
                <div className="cine-interactive glass-surface rounded-2xl border p-4">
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
                <div className="cine-interactive glass-surface rounded-2xl border p-4">
                  <p className="text-xs font-medium text-muted-foreground">Chết / loại</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    <SmoothNumber value={flockReport.summary.totalMortalityCount} /> /{" "}
                    <SmoothNumber value={flockReport.summary.totalCulledCount} />
                  </p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Tổng hợp từ nhật ký đàn, lượng thức ăn, nước uống và các sự kiện ghi nhận.
              </p>

              {/* Chi tiết nhật ký ngày nuôi & tiêm phòng từ /reports/flocks/{id} */}
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="glass-surface overflow-x-auto rounded-2xl border">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <CalendarDays className="h-3.5 w-3.5 text-primary-text" aria-hidden />
                      Diễn biến nhật ký ngày nuôi ({flockReport.timeline.length})
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {flockReport.feedRecords.length} cám · {flockReport.waterRecords.length} nước
                      {" · "}
                      {flockReport.careRecords.length} chăm sóc
                    </span>
                  </div>
                  {flockReport.timeline.length === 0 ? (
                    <p className="p-4 text-xs text-muted-foreground">
                      Chưa ghi nhận nhật ký theo ngày cho lứa nuôi này.
                    </p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead className="border-b border-border bg-secondary/40 text-left font-semibold text-muted-foreground">
                        <tr>
                          <th className="whitespace-nowrap px-3.5 py-2">Ngày (Tuổi)</th>
                          <th className="whitespace-nowrap px-3.5 py-2">Cân TB</th>
                          <th className="whitespace-nowrap px-3.5 py-2">Thức ăn / Nước</th>
                          <th className="whitespace-nowrap px-3.5 py-2">Hao hụt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {flockReport.timeline.slice(0, 6).map((row) => (
                          <tr key={row.id} className="transition-colors hover:bg-secondary/35">
                            <td className="whitespace-nowrap px-3.5 py-2 font-mono text-foreground tabular">
                              {row.recordDate} ({row.ageInDays}d)
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 font-mono tabular">
                              {row.averageWeight !== undefined
                                ? `${formatNumber(row.averageWeight, "kg")}`
                                : "—"}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 font-mono text-muted-foreground tabular">
                              {row.feedAmount !== undefined ? `${formatNumber(row.feedAmount)} kg` : "—"}
                              {" / "}
                              {row.waterAmount !== undefined ? `${formatNumber(row.waterAmount)} L` : "—"}
                            </td>
                            <td className="whitespace-nowrap px-3.5 py-2 font-mono tabular">
                              {row.mortalityCount + row.cullCount} con
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="glass-surface overflow-hidden rounded-2xl border">
                  <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Syringe className="h-3.5 w-3.5 text-normal" aria-hidden />
                      Lịch sử tiêm phòng ({flockReport.vaccinations.length})
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {flockReport.events.length} sự kiện đàn
                    </span>
                  </div>
                  {flockReport.vaccinations.length === 0 ? (
                    <p className="p-4 text-xs text-muted-foreground">
                      Chưa ghi nhận mũi tiêm phòng nào cho đàn này.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border/70 text-xs">
                      {flockReport.vaccinations.slice(0, 6).map((vac) => (
                        <li
                          key={vac.id}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/35"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {vac.vaccineName}
                            </p>
                            <p className="mt-0.5 text-muted-foreground">
                              {vac.dosage ? `${vac.dosage} · ` : ""}
                              {vac.administeredBy ? `Người tiêm: ${vac.administeredBy}` : "Đã tiêm"}
                            </p>
                          </div>
                          <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular">
                            {formatDate(vac.administeredAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {flockOptions.length > 1 ? (
                <div className="glass-surface overflow-x-auto rounded-2xl border">
                  <div className="border-b border-border px-4 py-2.5 text-xs font-semibold text-foreground">
                    So sánh nhanh giữa các đàn ({flockOptions.length} đàn)
                  </div>
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-secondary/40 text-left text-xs font-semibold text-muted-foreground">
                      <tr>
                        <th className="whitespace-nowrap px-4 py-2.5">Mã đàn</th>
                        <th className="whitespace-nowrap px-4 py-2.5">Giống</th>
                        <th className="whitespace-nowrap px-4 py-2.5">Tuổi & Giai đoạn</th>
                        <th className="whitespace-nowrap px-4 py-2.5">Số con hiện tại</th>
                        <th className="whitespace-nowrap px-4 py-2.5">Tỷ lệ sống</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {flockOptions.map((item) => {
                        const surv = survivalRatePercent(item);
                        return (
                          <tr
                            key={item.id}
                            className={cn(
                              "transition-colors hover:bg-secondary/40",
                              item.id === flockId && "bg-primary/8",
                            )}
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs font-semibold text-primary-text">
                              <button
                                type="button"
                                onClick={() => setFlockId(item.id)}
                                className="hover:underline"
                              >
                                {item.code}
                              </button>
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                              {item.breedType ?? "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 tabular">
                              {item.ageInDays} ngày · {STAGE_LABELS[item.developmentStage]}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 tabular">
                              {formatNumber(item.currentCount, undefined, 0)} /{" "}
                              {formatNumber(item.initialCount, undefined, 0)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 font-semibold tabular">
                              {surv !== null ? formatNumber(surv, "%", 1) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
