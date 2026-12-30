import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Camera,
  Play,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  analyzeAnomaly,
  buildDemoAnomaly,
  buildDemoForecast,
  DEMO_RISK_EVALUATIONS,
  evaluateHouseRisk,
  forecastEnvironment,
} from "../api/ai";
import { api } from "../api/client";
import { DEMO_HOUSE_NAMES } from "../api/devices";
import { FLOCK_STAGE_LABELS, METRIC_LABELS, METRIC_UNITS } from "../api/labels";
import type {
  AnomalyResult,
  FlockStage,
  ForecastResult,
  House,
  PageResponse,
  RiskEvaluationResult,
  SensorMetric,
  SensorReading,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { CountUpValue, SmoothNumber } from "../components/MotionPrimitives";
import { SlidingTabs } from "../components/SlidingTabs";
import { Sparkline } from "../components/Sparkline";
import { StatusBadge, type BadgeTone } from "../components/StatusBadge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { formatDate } from "../lib/format";

type AiTab = "risk" | "forecast" | "anomaly";

const METRIC_OPTIONS: SensorMetric[] = ["TEMPERATURE", "HUMIDITY", "NH3"];
const HORIZON_OPTIONS = [
  { value: "15", label: "15 phút" },
  { value: "30", label: "30 phút" },
  { value: "60", label: "60 phút" },
] as const;

const selectClass =
  "h-9 rounded-xl border border-input bg-card/70 px-3 text-sm text-foreground backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

const RISK_LEVEL_LABELS: Record<string, string> = {
  LOW: "Rủi ro thấp",
  NORMAL: "Bình thường",
  MEDIUM: "Rủi ro trung bình",
  HIGH: "Rủi ro cao",
  CRITICAL: "Nguy hiểm",
};

const FACTOR_LABELS: Record<string, string> = {
  temperatureRisk: "Rủi ro nhiệt độ",
  humidityRisk: "Rủi ro độ ẩm",
  nh3Risk: "Rủi ro khí NH₃",
  airQualityRisk: "Rủi ro chất lượng không khí",
  dataFreshness: "Độ mới dữ liệu",
  flockPresence: "Trạng thái đàn",
  sensorHealth: "Tình trạng cảm biến",
  latestObserved: "Giá trị quan sát mới nhất",
  delta: "Chênh lệch dự báo",
  trend: "Xu hướng",
  zScorePeak: "Đỉnh lệch chuẩn (Z-score)",
  samplesEvaluated: "Số mẫu đánh giá",
  staleSamples: "Số mẫu trễ tín hiệu",
};

const ACTION_CODE_LABELS: Record<string, string> = {
  MAINTAIN_VENTILATION: "Duy trì thông gió",
  INCREASE_VENTILATION: "Tăng thông gió",
  CHECK_WATER_SYSTEM: "Kiểm tra hệ thống nước",
  MONITOR_AFTERNOON_PEAK: "Theo dõi đỉnh nhiệt chiều",
  PREHEAT_BEFORE_PLACEMENT: "Sưởi ấm trước khi nhập đàn",
  TURN_ON_FAN: "Bật quạt thông gió",
  TURN_ON_HEATER: "Bật đèn sưởi",
};

const ANOMALY_FLAG_LABELS: Record<string, string> = {
  SUSTAINED_DRIFT: "Trôi chỉ số kéo dài",
  SPIKE: "Tăng đột biến",
  DROP: "Giảm đột biến",
  STALE_DATA: "Dữ liệu bị trễ",
};

const AI_MODEL_LABELS: Record<string, string> = {
  rule_baseline: "Luật ngưỡng cơ sở",
  timeseries_regression: "Hồi quy chuỗi thời gian",
  anomaly_baseline: "Phát hiện bất thường cơ sở",
  rolling_zscore_iqr: "Rolling Z-score & IQR",
};

function labelAiKey(key: string): string {
  return FACTOR_LABELS[key] ?? key;
}

function labelAiModel(name?: string): string {
  if (!name) return "—";
  return AI_MODEL_LABELS[name] ?? name;
}

function riskTone(level?: string): BadgeTone {
  const upper = (level ?? "").toUpperCase();
  if (upper === "CRITICAL" || upper === "HIGH") return "critical";
  if (upper === "MEDIUM") return "warning";
  if (upper === "LOW" || upper === "NORMAL") return "normal";
  return "secondary";
}

function readText(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return JSON.stringify(record);
}

function formatEntryValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function forecastToSeries(result: ForecastResult): SensorReading[] {
  const items = result.forecasts ?? [];
  return items
    .map((item, index): SensorReading | null => {
      const raw = item.predictedValue ?? item.value;
      const numeric = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(numeric)) return null;
      return {
        id: `fc-${index}`,
        deviceId: "ai-forecast",
        houseId: result.houseId,
        metric: result.metric,
        value: String(numeric),
        unit: METRIC_UNITS[result.metric],
        ...(typeof item.predictedTime === "string" ? { measuredAt: item.predictedTime } : {}),
      };
    })
    .filter((entry): entry is SensorReading => entry !== null);
}

export function AiInsightsPage() {
  const { isDemo, isStaffOnly, canAccessHouse } = useAuth();

  const [tab, setTab] = useState<AiTab>("risk");
  const [houses, setHouses] = useState<House[]>([]);
  const [houseId, setHouseId] = useState(isDemo ? "h-b" : "");
  const [metric, setMetric] = useState<SensorMetric>("TEMPERATURE");
  const [horizonMinutes, setHorizonMinutes] = useState(30);

  const [riskResult, setRiskResult] = useState<RiskEvaluationResult | null>(null);
  const [forecastResult, setForecastResult] = useState<ForecastResult | null>(null);
  const [anomalyResult, setAnomalyResult] = useState<AnomalyResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    api
      .get<PageResponse<House>>("/houses?page=0&size=100")
      .then((page) => {
        if (!cancelled) {
          const scoped = isStaffOnly
            ? page.content.filter((h) => canAccessHouse(h.id))
            : page.content;
          setHouses(scoped);
          setHouseId((current) =>
            scoped.some((h) => h.id === current) ? current : (scoped[0]?.id ?? ""),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tải được danh sách chuồng");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, isStaffOnly, canAccessHouse]);

  const houseOptions = useMemo(() => {
    if (isDemo) {
      return Object.entries(DEMO_HOUSE_NAMES).map(([id, name]) => ({ id, name }));
    }
    return houses.map((house) => ({ id: house.id, name: house.name }));
  }, [houses, isDemo]);

  const shownRisk = isDemo
    ? (DEMO_RISK_EVALUATIONS[houseId] ?? DEMO_RISK_EVALUATIONS["h-a"] ?? null)
    : riskResult;
  const shownForecast = useMemo(
    () => (isDemo ? buildDemoForecast(houseId || "h-b", metric, horizonMinutes) : forecastResult),
    [isDemo, houseId, metric, horizonMinutes, forecastResult],
  );
  const shownAnomaly = useMemo(
    () => (isDemo ? buildDemoAnomaly(houseId || "h-b", metric) : anomalyResult),
    [isDemo, houseId, metric, anomalyResult],
  );

  const handleRun = async () => {
    if (isDemo || !houseId) return;
    setRunning(true);
    setError(null);
    try {
      if (tab === "risk") {
        setRiskResult(await evaluateHouseRisk(houseId));
      } else if (tab === "forecast") {
        setForecastResult(await forecastEnvironment({ houseId, metric, horizonMinutes }));
      } else {
        setAnomalyResult(await analyzeAnomaly({ houseId, metric, sensitivity: 0.9 }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không chạy được phân tích AI");
    } finally {
      setRunning(false);
    }
  };

  const forecastSeries = useMemo(
    () => (shownForecast ? forecastToSeries(shownForecast) : []),
    [shownForecast],
  );

  return (
    <div className="cine-page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-foreground">
            AI Insights
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isDemo
              ? "Đang xem kết quả mô phỏng — không gọi dịch vụ AI trực tiếp."
              : "Đánh giá rủi ro tổng hợp, dự báo môi trường ngắn hạn và phát hiện bất thường theo từng chuồng."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#/control"
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-card/70 px-3 text-xs font-semibold text-primary-text backdrop-blur-md transition-colors hover:bg-secondary"
          >
            Duyệt đề xuất ở Điều khiển
            <ArrowRight className="size-3.5" aria-hidden />
          </a>
          {!isDemo ? (
            <Button size="sm" disabled={running || !houseId} onClick={() => void handleRun()}>
              {running ? <Spinner /> : <Play className="size-3.5" aria-hidden />}
              {running ? "Đang phân tích…" : "Chạy phân tích"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Phương án 2: Thẻ kính .glass-surface + vạch nhấn trái Tím nhạt Indigo/Violet */}
      <div
        role="note"
        className="glass-surface cine-sheen flex items-start gap-3 rounded-xl border border-l-[3px] border-l-[#6d28d9] px-4 py-3 text-sm text-foreground dark:border-l-[#a78bfa]"
      >
        <span
          aria-hidden
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#6d28d9]/30 bg-[#6d28d9]/12 text-[#6d28d9] dark:border-[#a78bfa]/35 dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]"
        >
          <ShieldAlert className="size-4" />
        </span>
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">
              Hỗ trợ quyết định vận hành — Không phải chẩn đoán thú y
            </span>
            <span className="inline-flex shrink-0 items-center rounded-full border border-[#6d28d9]/30 bg-[#6d28d9]/12 px-2.5 py-0.5 text-xs font-medium text-[#6d28d9] dark:border-[#a78bfa]/35 dark:bg-[#a78bfa]/15 dark:text-[#c4b5fd]">
              Chỉ mang tính tham khảo
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            AI chỉ tạo cảnh báo và đề xuất tham khảo; AI không bao giờ điều khiển trực tiếp thiết
            bị. Mọi đề xuất cần được quản lý duyệt tại trang Điều khiển và đi qua kiểm tra an toàn ở
            backend.
          </p>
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingTabs
          ariaLabel="Chế độ phân tích AI"
          value={tab}
          onChange={setTab}
          items={[
            { value: "risk" as const, label: "Đánh giá rủi ro", icon: Sparkles },
            { value: "forecast" as const, label: "Dự báo môi trường", icon: TrendingUp },
            { value: "anomaly" as const, label: "Phát hiện bất thường", icon: Activity },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <span>Chuồng</span>
            <select
              className={selectClass}
              value={houseId}
              onChange={(event) => setHouseId(event.target.value)}
            >
              {houseOptions.length === 0 ? <option value="">Chưa có chuồng</option> : null}
              {houseOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
          {tab !== "risk" ? (
            <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span>Chỉ số</span>
              <select
                className={selectClass}
                value={metric}
                onChange={(event) => setMetric(event.target.value as SensorMetric)}
              >
                {METRIC_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {METRIC_LABELS[option]}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </div>

      {tab === "risk" ? (
        <section
          key={`risk-${houseId}`}
          className="cine-panel space-y-4"
          aria-label="Đánh giá rủi ro chuồng"
        >
          {!shownRisk ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chưa có kết quả đánh giá rủi ro cho chuồng này. Chọn chuồng và bấm{" "}
              <strong>Chạy phân tích</strong> để gọi AI Service tổng hợp từ cảm biến, dự báo và giai
              đoạn đàn.
            </Card>
          ) : (
            <>
              <Card className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={riskTone(shownRisk.level)}>
                        {RISK_LEVEL_LABELS[shownRisk.level.toUpperCase()] ?? shownRisk.level}
                      </StatusBadge>
                      {shownRisk.flockStage ? (
                        <StatusBadge tone="cold">
                          {FLOCK_STAGE_LABELS[shownRisk.flockStage as FlockStage] ??
                            shownRisk.flockStage}
                          {shownRisk.flockAgeDays !== undefined
                            ? ` · ${shownRisk.flockAgeDays} ngày`
                            : ""}
                        </StatusBadge>
                      ) : null}
                      {isDemo ? <StatusBadge tone="secondary">Mô phỏng</StatusBadge> : null}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground tabular">
                      Mô hình:{" "}
                      <span className="font-medium text-foreground">
                        {labelAiModel(shownRisk.modelName)}
                      </span>{" "}
                      (<span className="font-mono">{shownRisk.modelVersion ?? "—"}</span>)
                      {" · "}Tạo lúc {formatDate(shownRisk.generatedAt)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-border pt-4 md:grid-cols-2">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Bằng chứng quan sát ({shownRisk.evidence.length})
                    </h2>
                    {shownRisk.evidence.length === 0 ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Không ghi nhận bằng chứng bất thường.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-2 text-sm text-foreground">
                        {shownRisk.evidence.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span
                              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                              aria-hidden
                            />
                            <span>
                              {readText(item, ["summary", "message", "description", "detail"])}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border-t border-border pt-4 md:border-l md:border-t-0 md:pl-4 md:pt-0">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Yếu tố đóng góp
                    </h2>
                    {shownRisk.contributingFactors &&
                    Object.keys(shownRisk.contributingFactors).length > 0 ? (
                      <dl className="mt-2 divide-y divide-border/50 text-xs">
                        {Object.entries(shownRisk.contributingFactors).map(([key, value]) => (
                          <div
                            key={key}
                            className="flex items-baseline justify-between gap-4 py-1.5"
                          >
                            <dt className="font-medium text-muted-foreground">{labelAiKey(key)}</dt>
                            <dd className="text-right font-semibold text-foreground">
                              {formatEntryValue(value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Chưa có yếu tố phân tách chi tiết.
                      </p>
                    )}
                  </div>
                </div>
              </Card>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    Đề xuất tham khảo ({shownRisk.recommendations.length})
                  </h2>
                  <a
                    href="#/control"
                    className="text-xs font-semibold text-primary-text underline-offset-4 hover:underline"
                  >
                    Mở trang Điều khiển để duyệt →
                  </a>
                </div>
                {shownRisk.recommendations.length === 0 ? (
                  <Card className="p-6 text-center text-sm text-muted-foreground">
                    Không có hành động can thiệp nào được đề xuất ở thời điểm hiện tại.
                  </Card>
                ) : (
                  <div className="cine-stagger space-y-2">
                    {shownRisk.recommendations.map((rec, idx) => (
                      <Card key={idx} className="cine-interactive p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {typeof rec.actionCode === "string" ? (
                            <span className="text-xs font-semibold text-primary-text">
                              {ACTION_CODE_LABELS[rec.actionCode] ?? rec.actionCode}
                            </span>
                          ) : null}
                          {typeof rec.targetType === "string" ? (
                            <StatusBadge tone={rec.targetType === "DEVICE" ? "attention" : "cold"}>
                              {rec.targetType === "DEVICE"
                                ? "Cần duyệt lệnh thiết bị"
                                : "Thao tác nhân viên"}
                            </StatusBadge>
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-sm text-foreground">
                          {readText(rec, ["summary", "message", "description", "reason"])}
                        </p>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      ) : null}

      {tab === "forecast" ? (
        <section
          key={`fc-${houseId}-${metric}-${horizonMinutes}`}
          className="cine-panel space-y-4"
          aria-label="Dự báo môi trường"
        >
          <Card className="flex flex-wrap items-center gap-3 p-3.5">
            <span className="text-xs font-semibold text-muted-foreground">Chân trời dự báo</span>
            <SlidingTabs
              role="group"
              ariaLabel="Chân trời dự báo"
              size="sm"
              framed
              value={String(horizonMinutes)}
              onChange={(next) => setHorizonMinutes(Number(next))}
              items={HORIZON_OPTIONS}
            />
          </Card>

          {!shownForecast ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chọn chuồng, chỉ số và chân trời dự báo rồi bấm <strong>Chạy phân tích</strong> để dự
              báo xu hướng môi trường ngắn hạn.
            </Card>
          ) : (
            <>
              <div className="cine-stagger grid gap-3 sm:grid-cols-3">
                <Card className="cine-interactive p-4">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Dự báo {METRIC_LABELS[shownForecast.metric]} (+{shownForecast.horizonMinutes}{" "}
                    phút)
                  </div>
                  <div className="mt-1 text-2xl font-bold text-foreground tabular">
                    <CountUpValue
                      key={`fval-${houseId}-${metric}-${horizonMinutes}`}
                      value={shownForecast.value}
                      decimals={1}
                      unit={METRIC_UNITS[shownForecast.metric]}
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Mốc mục tiêu: {formatDate(shownForecast.targetTime)}
                  </div>
                </Card>

                <Card className="cine-interactive p-4">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Khoảng bất định (±)
                  </div>
                  <div className="mt-1 text-2xl font-bold text-foreground tabular">
                    {shownForecast.uncertainty !== undefined ? (
                      <>
                        ±{" "}
                        <SmoothNumber
                          value={shownForecast.uncertainty}
                          decimals={1}
                          suffix={` ${METRIC_UNITS[shownForecast.metric]}`}
                        />
                      </>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Mô hình:{" "}
                    <span className="font-medium text-foreground">
                      {labelAiModel(shownForecast.modelName)}
                    </span>
                  </div>
                </Card>

                <Card className="cine-interactive flex flex-col justify-between p-4">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Đường dự báo ngắn hạn
                  </div>
                  <div className="mt-2">
                    <Sparkline
                      key={`fc-spark-${houseId}-${metric}-${horizonMinutes}`}
                      series={forecastSeries}
                      width={220}
                      height={44}
                      className="h-11 w-full"
                      label={`Xu hướng dự báo ${METRIC_LABELS[shownForecast.metric]}`}
                    />
                  </div>
                </Card>
              </div>

              {shownForecast.baselineComparison &&
              Object.keys(shownForecast.baselineComparison).length > 0 ? (
                <Card className="p-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    So sánh với giá trị hiện tại & phiên bản mô hình
                  </h2>
                  <dl className="mt-2 divide-y divide-border/50 text-xs">
                    {Object.entries(shownForecast.baselineComparison).map(([key, value]) => (
                      <div key={key} className="flex items-baseline justify-between gap-4 py-1.5">
                        <dt className="font-medium text-muted-foreground">{labelAiKey(key)}</dt>
                        <dd className="text-right font-mono font-semibold text-foreground tabular">
                          {formatEntryValue(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-xs text-muted-foreground tabular">
                    Phiên bản:{" "}
                    <span className="font-mono">{shownForecast.modelVersion ?? "—"}</span> · Tạo lúc{" "}
                    {formatDate(shownForecast.generatedAt)}
                  </p>
                </Card>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {tab === "anomaly" ? (
        <section
          key={`anom-${houseId}-${metric}`}
          className="cine-panel space-y-4"
          aria-label="Phát hiện bất thường"
        >
          {!shownAnomaly ? (
            <Card className="p-8 text-center text-sm text-muted-foreground">
              Chọn chuồng và chỉ số cần kiểm tra rồi bấm <strong>Chạy phân tích</strong> để quét bất
              thường chuỗi thời gian.
            </Card>
          ) : (
            <>
              <div className="cine-stagger grid gap-3 sm:grid-cols-3">
                <Card className="cine-interactive p-4">
                  <div className="text-xs font-semibold text-muted-foreground">Điểm bất thường</div>
                  <div className="mt-1 text-2xl font-bold text-foreground tabular">
                    <CountUpValue
                      key={`ascore-${houseId}-${metric}`}
                      value={Math.round(shownAnomaly.anomalyScore * 100)}
                      unit="%"
                    />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Chỉ số: {METRIC_LABELS[shownAnomaly.metric]}
                  </div>
                </Card>
                <Card className="cine-interactive p-4">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Số cờ bất thường
                  </div>
                  <div className="mt-1 text-2xl font-bold text-foreground tabular">
                    <SmoothNumber value={shownAnomaly.flags.length} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Phương pháp:{" "}
                    <span className="font-medium text-foreground">
                      {labelAiModel(shownAnomaly.baselineMethod)}
                    </span>
                  </div>
                </Card>
                <Card className="cine-interactive p-4">
                  <div className="text-xs font-semibold text-muted-foreground">
                    Thông tin mô hình
                  </div>
                  <div className="mt-1 truncate text-sm font-semibold text-foreground">
                    {labelAiModel(shownAnomaly.modelName)}
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground tabular">
                    v{shownAnomaly.modelVersion ?? "—"} · {formatDate(shownAnomaly.generatedAt)}
                  </div>
                </Card>
              </div>

              <Card className="p-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cảnh báo & bằng chứng bất thường
                </h2>
                {shownAnomaly.flags.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Không phát hiện mẫu bất thường nào trong cửa sổ đánh giá gần nhất.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2 text-sm text-foreground">
                    {shownAnomaly.flags.map((flag, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <StatusBadge tone="warning">
                          {typeof flag.type === "string"
                            ? (ANOMALY_FLAG_LABELS[flag.type] ?? flag.type)
                            : "Bất thường"}
                        </StatusBadge>
                        <span>{readText(flag, ["message", "summary", "description"])}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {shownAnomaly.evidence && Object.keys(shownAnomaly.evidence).length > 0 ? (
                  <dl className="mt-4 divide-y divide-border/50 border-t border-border pt-3 text-xs">
                    {Object.entries(shownAnomaly.evidence).map(([key, value]) => (
                      <div key={key} className="flex items-baseline justify-between gap-4 py-1.5">
                        <dt className="font-medium text-muted-foreground">{labelAiKey(key)}</dt>
                        <dd className="text-right font-mono font-semibold text-foreground tabular">
                          {formatEntryValue(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </Card>
            </>
          )}
        </section>
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <div className="flex items-start gap-3">
          <Camera className="mt-0.5 size-5 shrink-0 text-primary-text" aria-hidden />
          <div>
            <p className="font-semibold text-foreground">
              Phân tích hình ảnh chuồng & phát hiện tụ đàn (Camera & AI Vision)
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tải ảnh/video từ chuồng lên để chạy mô hình YOLO nhận diện cá thể, thống kê phân bố 3
              vùng Trái / Giữa / Phải và phát hiện cụm tụ đàn dày DBSCAN.
            </p>
          </div>
        </div>
        <a
          href="#/camera"
          className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-border bg-secondary/60 px-3 text-xs font-semibold text-primary-text transition-colors hover:bg-secondary"
        >
          Mở Camera & AI Vision
          <ArrowRight className="size-3.5" aria-hidden />
        </a>
      </Card>
    </div>
  );
}
