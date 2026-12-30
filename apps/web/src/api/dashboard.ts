import { api } from "./client";
import type { Farm, House, PageResponse, SensorReading } from "./types";
import { tempLevel, type TempLevel } from "@/lib/temperature";

/**
 * Mô hình dữ liệu cho bảng điều khiển.
 *
 * Nguồn live (backend Wave 4B):
 * - GET /dashboard/summary              → trang trại, chuồng, cảm biến mới nhất, cảnh báo mở, job AI
 * - GET /flocks?status=ACTIVE           → đàn đang nuôi + giai đoạn (backend tính tuổi)
 * - GET /reports/houses/{id}/environment → chuỗi 24h thật cho biểu đồ
 */

export interface BackendAlert {
  id: string;
  alertType: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  houseId?: string;
  flockId?: string;
  title: string;
  description?: string;
  createdAt: string;
}

export interface BackendAnalysisJob {
  id: string;
  taskType: "DETECTION" | "TRACKING" | "BEHAVIOR" | "COUNTING";
  status: string;
  modelName?: string;
  createdAt: string;
}

export interface BackendDashboardSummary {
  counts: {
    totalFarms: number;
    totalHouses: number;
    activeFlocks: number;
    onlineDevices: number;
    openAlerts: number;
  };
  farms: Farm[];
  houses: House[];
  openAlerts: BackendAlert[];
  latestSensors: SensorReading[];
  latestAI: BackendAnalysisJob[];
}

export interface BackendFlock {
  id: string;
  houseId: string;
  code: string;
  breedType?: string;
  startDate: string;
  initialCount: number;
  currentCount: number;
  ageInDays: number;
  developmentStage: "BROODING" | "GROWING" | "FINISHING";
  status: string;
}

interface EnvironmentMetric {
  metric: "TEMPERATURE" | "HUMIDITY" | "NH3";
  unit: string;
  sampleCount: number;
  minValue: number;
  maxValue: number;
  avgValue: number;
  latestValue: number;
  series: SensorReading[];
}

interface EnvironmentReport {
  house: House;
  from: string;
  to: string;
  metrics: EnvironmentMetric[];
}

export class EmptyDashboardError extends Error {
  constructor(message = "Trại chưa có trang trại hoặc chuồng nào") {
    super(message);
    this.name = "EmptyDashboardError";
  }
}

export interface FlockInfo {
  id: string;
  code: string;
  breedType: string;
  ageInDays: number;
  stage: "BROODING" | "GROWING" | "FINISHING";
  currentCount: number;
  initialCount: number;
}

export type HouseDataState = "ok" | "stale" | "no-data";

export interface HouseStatus extends House {
  temp: number | null;
  humidity: number | null;
  nh3: number | null;
  level: TempLevel | null;
  dataState: HouseDataState;
  measuredAt: string | null;
  deviceCode: string | null;
  flock: FlockInfo | null;
}

export interface AlertItem {
  id: string;
  houseId: string | undefined;
  houseCode: string;
  title: string;
  description: string;
  severity: "info" | "attention" | "critical";
  alertType: string;
  minutesAgo: number;
}

export interface MetricItem {
  key: string;
  label: string;
  value: string;
  unit: string;
  note: string;
  tone?: "default" | "attention" | "critical";
}

export interface ChartPoint {
  time: string;
  temp: number;
  humidity: number | null;
  nh3?: number | null;
}

export interface SeriesSet {
  houseId: string;
  houseCode: string;
  points: ChartPoint[];
  sampleCount: number;
}

export interface AiJobItem {
  id: string;
  taskLabel: string;
  status: string;
  statusLabel: string;
  modelName: string;
  createdAt: string;
}

export interface RiskEstimate {
  score: number;
  label: string;
  note: string;
  factors: string[];
}

export interface DashboardModel {
  farm: Farm | null;
  counts: BackendDashboardSummary["counts"];
  houses: HouseStatus[];
  alerts: AlertItem[];
  metrics: MetricItem[];
  seriesSets: SeriesSet[];
  aiJobs: AiJobItem[];
  risk: RiskEstimate;
  updatedAt: string | null;
  flockSummary: { flocks: number; birds: number; housesWithoutFlock: number };
}

const STALE_MINUTES = 15;

export const DEMO_SERIES: ChartPoint[] = [
  { time: "02:00", temp: 24.8, humidity: 65, nh3: 7 },
  { time: "04:00", temp: 24.2, humidity: 67, nh3: 6 },
  { time: "06:00", temp: 24.6, humidity: 66, nh3: 7 },
  { time: "08:00", temp: 25.9, humidity: 63, nh3: 8 },
  { time: "10:00", temp: 27.2, humidity: 60, nh3: 9 },
  { time: "12:00", temp: 28.4, humidity: 58, nh3: 10 },
  { time: "14:00", temp: 29.8, humidity: 56, nh3: 11 },
  { time: "16:00", temp: 29.1, humidity: 58, nh3: 10 },
  { time: "18:00", temp: 28.0, humidity: 60, nh3: 9 },
  { time: "20:00", temp: 26.5, humidity: 62, nh3: 8 },
  { time: "22:00", temp: 25.4, humidity: 63, nh3: 8 },
  { time: "00:00", temp: 24.9, humidity: 62, nh3: 8 },
];

const DEMO_FARM: Farm = {
  id: "farm-1",
  code: "FARM_01",
  name: "Trang trại Gia cầm Thông minh",
  address: "Khu Nông nghiệp Công nghệ cao",
  status: "ACTIVE",
};

const DEMO_HOUSES: Array<{
  code: string;
  temp: number;
  humidity: number;
  nh3: number;
  ageDays: number | null;
}> = [
  { code: "CHUỒNG A", temp: 25.4, humidity: 62, nh3: 8, ageDays: 12 },
  { code: "CHUỒNG B", temp: 29.8, humidity: 78, nh3: 21, ageDays: 21 },
  { code: "CHUỒNG C", temp: 27.9, humidity: 70, nh3: 14, ageDays: 34 },
  { code: "CHUỒNG D", temp: 21.3, humidity: 58, nh3: 5, ageDays: null },
];

function demoHouse(entry: (typeof DEMO_HOUSES)[number], index: number): HouseStatus {
  const level = tempLevel(entry.temp);
  return {
    id: `h-${index}`,
    farmId: DEMO_FARM.id,
    code: entry.code,
    name: entry.code.replace("CHUỒNG", "Chuồng"),
    capacity: 2000,
    status: "ACTIVE",
    temp: entry.temp,
    humidity: entry.humidity,
    nh3: entry.nh3,
    level,
    dataState: "ok",
    measuredAt: new Date().toISOString(),
    deviceCode: `IOT-${String.fromCharCode(65 + index)}-TH`,
    flock:
      entry.ageDays === null
        ? null
        : {
            id: `flock-${index}`,
            code: `FLOCK-${String.fromCharCode(65 + index)}-2026-12`,
            breedType: index === 1 ? "COBB_500" : "ROSS_308",
            ageInDays: entry.ageDays,
            stage: stageFromAge(entry.ageDays),
            currentCount: index === 2 ? 1462 : 1988,
            initialCount: index === 2 ? 1500 : 2000,
          },
  };
}

export function stageFromAge(ageInDays: number): FlockInfo["stage"] {
  if (ageInDays <= 14) {
    return "BROODING";
  }
  if (ageInDays <= 28) {
    return "GROWING";
  }
  return "FINISHING";
}

const DEMO_CHART_OFFSETS = [0, 4.4, 2.5, -4.1];
const DEMO_HUMIDITY_OFFSETS = [0, 16, 8, -4];
const DEMO_NH3_OFFSETS = [0, 13, 6, -3];

const DEMO_ALERTS: AlertItem[] = [
  {
    id: "alert-1",
    houseId: "h-1",
    houseCode: "CHUỒNG B",
    title: "Nhiệt độ vượt ngưỡng chú ý",
    description: "Nhiệt độ 29,8°C vượt ngưỡng chú ý 27°C trong 6 giờ gần nhất.",
    severity: "attention",
    alertType: "THRESHOLD_EXCEEDED",
    minutesAgo: 18,
  },
];

const DEMO_HOUSE_STATUS = DEMO_HOUSES.map(demoHouse);
const DEMO_BIRDS = DEMO_HOUSE_STATUS.reduce(
  (total, house) => total + (house.flock?.currentCount ?? 0),
  0,
);

export const DEMO_DASHBOARD: DashboardModel = {
  farm: DEMO_FARM,
  counts: { totalFarms: 1, totalHouses: 4, activeFlocks: 3, onlineDevices: 8, openAlerts: 1 },
  houses: DEMO_HOUSE_STATUS,
  alerts: DEMO_ALERTS,
  metrics: [
    {
      key: "temp",
      label: "Nhiệt độ trung bình",
      value: "26,1",
      unit: "°C",
      note: "TB 4 chuồng · mẫu",
    },
    {
      key: "humidity",
      label: "Độ ẩm trung bình",
      value: "67",
      unit: "%",
      note: "TB 4 chuồng · mẫu",
    },
    {
      key: "nh3",
      label: "NH₃ cao nhất",
      value: "21",
      unit: "ppm",
      note: "Chuồng B · mẫu",
      tone: "attention",
    },
  ],
  seriesSets: DEMO_HOUSES.map((entry, index) => ({
    houseId: `h-${index}`,
    houseCode: entry.code,
    sampleCount: DEMO_SERIES.length,
    points: DEMO_SERIES.map((point) => ({
      time: point.time,
      temp: Math.round((point.temp + (DEMO_CHART_OFFSETS[index] ?? 0)) * 10) / 10,
      humidity:
        point.humidity !== null
          ? Math.min(96, Math.max(35, Math.round(point.humidity + (DEMO_HUMIDITY_OFFSETS[index] ?? 0))))
          : null,
      nh3:
        point.nh3 !== null && point.nh3 !== undefined
          ? Math.max(1, Math.round(point.nh3 + (DEMO_NH3_OFFSETS[index] ?? 0)))
          : null,
    })),
  })),
  aiJobs: [],
  risk: buildRisk(DEMO_HOUSE_STATUS, DEMO_ALERTS),
  updatedAt: new Date().toISOString(),
  flockSummary: { flocks: 3, birds: DEMO_BIRDS, housesWithoutFlock: 1 },
};

export function avg(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function formatVn(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

export function minutesSince(iso: string | null): number | null {
  if (!iso) {
    return null;
  }
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) {
    return null;
  }
  return Math.max(0, Math.round((Date.now() - time) / 60000));
}

function formatClock(iso: string | null): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function aggregateSensors(sensors: SensorReading[]): {
  temp: number | null;
  humidity: number | null;
  nh3: number | null;
  measuredAt: string | null;
  deviceCode: string | null;
} {
  const pick = (metric: SensorReading["metric"]) =>
    sensors.find((sensor) => sensor.metric === metric);
  const toNumber = (reading: SensorReading | undefined) => {
    const value = Number(reading?.value);
    return reading && Number.isFinite(value) ? value : null;
  };
  const tempReading = pick("TEMPERATURE");
  const measuredAt =
    sensors
      .map((sensor) => sensor.measuredAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;
  return {
    temp: toNumber(tempReading),
    humidity: toNumber(pick("HUMIDITY")),
    nh3: toNumber(pick("NH3")),
    measuredAt,
    deviceCode: tempReading?.deviceCode ?? sensors[0]?.deviceCode ?? null,
  };
}

export function toHouseStatus(
  house: House,
  sensors: SensorReading[],
  flock: FlockInfo | null,
): HouseStatus {
  const { temp, humidity, nh3, measuredAt, deviceCode } = aggregateSensors(sensors);
  const minutes = minutesSince(measuredAt);
  const dataState: HouseDataState =
    temp === null ? "no-data" : minutes !== null && minutes > STALE_MINUTES ? "stale" : "ok";
  return {
    ...house,
    temp,
    humidity,
    nh3,
    level: temp === null ? null : tempLevel(temp),
    dataState,
    measuredAt,
    deviceCode,
    flock,
  };
}

function toFlockInfo(flock: BackendFlock): FlockInfo {
  return {
    id: flock.id,
    code: flock.code,
    breedType: flock.breedType ?? "—",
    ageInDays: flock.ageInDays,
    stage: flock.developmentStage,
    currentCount: flock.currentCount,
    initialCount: flock.initialCount,
  };
}

const ALERT_SEVERITY_MAP: Record<BackendAlert["severity"], AlertItem["severity"]> = {
  INFO: "info",
  WARNING: "attention",
  CRITICAL: "critical",
};

function toAlertItem(alert: BackendAlert, houses: House[]): AlertItem {
  const house = houses.find((entry) => entry.id === alert.houseId);
  return {
    id: alert.id,
    houseId: alert.houseId,
    houseCode: house ? house.code : "Toàn trại",
    title: alert.title,
    description: alert.description ?? "",
    severity: ALERT_SEVERITY_MAP[alert.severity] ?? "attention",
    alertType: alert.alertType,
    minutesAgo: minutesSince(alert.createdAt) ?? 0,
  };
}

const TASK_LABELS: Record<BackendAnalysisJob["taskType"], string> = {
  DETECTION: "Phát hiện vật thể",
  TRACKING: "Theo vết chuyển động",
  BEHAVIOR: "Phân tích hành vi",
  COUNTING: "Đếm số lượng gà",
};

const JOB_STATUS_LABELS: Record<string, string> = {
  PENDING: "Đang chờ",
  QUEUED: "Trong hàng đợi",
  RUNNING: "Đang chạy",
  SUCCEEDED: "Hoàn tất",
  COMPLETED: "Hoàn tất",
  FAILED: "Lỗi",
  CANCELLED: "Đã huỷ",
};

export function buildRisk(houses: HouseStatus[], alerts: AlertItem[]): RiskEstimate {
  const factors: string[] = [];
  let score = 15;

  const critical = houses.filter((house) => house.level === "critical").length;
  const attention = houses.filter((house) => house.level === "attention").length;
  const cold = houses.filter((house) => house.level === "cold").length;
  const noData = houses.filter((house) => house.dataState === "no-data").length;

  if (critical > 0) {
    score += critical * 40;
    factors.push(`${critical} chuồng vượt ngưỡng nguy hiểm`);
  }
  if (attention > 0) {
    score += attention * 18;
    factors.push(`${attention} chuồng vượt ngưỡng chú ý`);
  }
  if (cold > 0) {
    score += cold * 8;
    factors.push(`${cold} chuồng dưới ngưỡng tối thiểu`);
  }
  if (noData > 0) {
    score += noData * 5;
    factors.push(`${noData} chuồng chưa có dữ liệu cảm biến`);
  }
  const openAlerts = alerts.length;
  if (openAlerts > 0) {
    score += openAlerts * 6;
    factors.push(`${openAlerts} cảnh báo đang mở`);
  }
  if (factors.length === 0) {
    factors.push("Không có chỉ số vượt ngưỡng");
  }

  const clamped = Math.min(95, Math.max(5, score));
  const label = clamped >= 75 ? "Cao" : clamped >= 45 ? "Trung bình" : "Thấp";
  return {
    score: clamped,
    label,
    note: "Ước tính từ ngưỡng nhiệt độ và cảnh báo đang mở — không phải kết quả mô hình AI.",
    factors,
  };
}

function buildMetrics(houses: HouseStatus[], updatedAt: string | null): MetricItem[] {
  const temps = houses
    .map((house) => house.temp)
    .filter((value): value is number => value !== null);
  const humidities = houses
    .map((house) => house.humidity)
    .filter((value): value is number => value !== null);
  const nh3Entries = houses.filter((house) => house.nh3 !== null);
  const hottestNh3 = nh3Entries.reduce<HouseStatus | null>(
    (worst, house) => (worst === null || (house.nh3 ?? 0) > (worst.nh3 ?? 0) ? house : worst),
    null,
  );
  const clock = formatClock(updatedAt);
  const avgTemp = temps.length > 0 ? avg(temps) : 0;
  const maxNh3 = hottestNh3?.nh3 ?? 0;
  const worstTempLevel = houses.reduce<TempLevel | null>((worst, house) => {
    if (house.level === null) {
      return worst;
    }
    if (worst === null) {
      return house.level;
    }
    const order: Record<TempLevel, number> = { normal: 0, cold: 1, attention: 2, critical: 3 };
    return order[house.level] > order[worst] ? house.level : worst;
  }, null);
  return [
    {
      key: "temp",
      label: "Nhiệt độ trung bình",
      value: temps.length > 0 ? formatVn(avgTemp) : "—",
      unit: temps.length > 0 ? "°C" : "",
      note: temps.length > 0 ? `TB ${temps.length} chuồng · ${clock}` : "Chưa có cảm biến nhiệt độ",
      tone:
        worstTempLevel === "critical"
          ? "critical"
          : worstTempLevel === "attention"
            ? "attention"
            : "default",
    },
    {
      key: "humidity",
      label: "Độ ẩm trung bình",
      value: humidities.length > 0 ? String(Math.round(avg(humidities))) : "—",
      unit: humidities.length > 0 ? "%" : "",
      note:
        humidities.length > 0
          ? `TB ${humidities.length} chuồng · ${clock}`
          : "Chưa có cảm biến độ ẩm",
    },
    {
      key: "nh3",
      label: "NH₃ cao nhất",
      value: nh3Entries.length > 0 ? formatVn(maxNh3, 0) : "—",
      unit: nh3Entries.length > 0 ? "ppm" : "",
      note: hottestNh3 ? `${hottestNh3.code} · ${clock}` : "Chưa có cảm biến khí",
      tone: maxNh3 >= 20 ? "attention" : "default",
    },
  ];
}

function buildingSeriesSets(
  houses: HouseStatus[],
  reports: Array<EnvironmentReport | null>,
): SeriesSet[] {
  return houses.map((house, index) => {
    const report = reports[index];
    const tempSeries =
      report?.metrics.find((metric) => metric.metric === "TEMPERATURE")?.series ?? [];
    const humiditySeries =
      report?.metrics.find((metric) => metric.metric === "HUMIDITY")?.series ?? [];
    const nh3Series =
      report?.metrics.find((metric) => metric.metric === "NH3")?.series ?? [];
    const humidityByTime = new Map(
      humiditySeries.map((reading) => [reading.measuredAt ?? reading.id, Number(reading.value)]),
    );
    const nh3ByTime = new Map(
      nh3Series.map((reading) => [reading.measuredAt ?? reading.id, Number(reading.value)]),
    );
    const points: ChartPoint[] = tempSeries
      .filter((reading) => Number.isFinite(Number(reading.value)))
      .sort((a, b) => (a.measuredAt ?? "").localeCompare(b.measuredAt ?? ""))
      .map((reading) => {
        const key = reading.measuredAt ?? reading.id;
        const hum = humidityByTime.get(key);
        const nh3 = nh3ByTime.get(key);
        return {
          time: reading.measuredAt ? formatClock(reading.measuredAt) : "",
          temp: Number(reading.value),
          humidity: hum !== undefined && Number.isFinite(hum) ? hum : null,
          nh3: nh3 !== undefined && Number.isFinite(nh3) ? nh3 : null,
        };
      });
    return {
      houseId: house.id,
      houseCode: house.code,
      points,
      sampleCount: tempSeries.length,
    };
  });
}

export async function fetchLiveDashboard(): Promise<DashboardModel> {
  const summary = await api.get<BackendDashboardSummary>("/dashboard/summary");
  const farm = summary.farms[0] ?? null;
  if (!farm || summary.houses.length === 0) {
    throw new EmptyDashboardError();
  }

  const sensorsByHouse = new Map<string, SensorReading[]>();
  for (const sensor of summary.latestSensors) {
    const list = sensorsByHouse.get(sensor.houseId) ?? [];
    list.push(sensor);
    sensorsByHouse.set(sensor.houseId, list);
  }

  const [flocksResult, ...reports] = await Promise.all([
    api
      .get<PageResponse<BackendFlock>>("/flocks?status=ACTIVE&page=0&size=100")
      .catch(() => ({ content: [], totalElements: 0, totalPages: 0, page: 0, size: 100 })),
    ...summary.houses.map((house) => {
      const to = new Date();
      const from = new Date(to.getTime() - 24 * 60 * 60 * 1000);
      const query = `?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
      return api
        .get<EnvironmentReport>(`/reports/houses/${house.id}/environment${query}`)
        .catch(() => null);
    }),
  ]);

  const flocksByHouse = new Map<string, FlockInfo>();
  for (const flock of flocksResult.content) {
    flocksByHouse.set(flock.houseId, toFlockInfo(flock));
  }

  const houses = summary.houses.map((house) =>
    toHouseStatus(house, sensorsByHouse.get(house.id) ?? [], flocksByHouse.get(house.id) ?? null),
  );

  const alerts = summary.openAlerts.map((alert) => toAlertItem(alert, summary.houses));
  const updatedAt =
    houses
      .map((house) => house.measuredAt)
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;

  const flocks = [...flocksByHouse.values()];
  const birds = flocks.reduce((total, flock) => total + flock.currentCount, 0);

  return {
    farm,
    counts: summary.counts,
    houses,
    alerts,
    metrics: buildMetrics(houses, updatedAt),
    seriesSets: buildingSeriesSets(houses, reports),
    aiJobs: summary.latestAI.map((job) => ({
      id: job.id,
      taskLabel: TASK_LABELS[job.taskType] ?? job.taskType,
      status: job.status,
      statusLabel: JOB_STATUS_LABELS[job.status] ?? job.status,
      modelName: job.modelName ?? "—",
      createdAt: job.createdAt,
    })),
    risk: buildRisk(houses, alerts),
    updatedAt,
    flockSummary: {
      flocks: flocks.length,
      birds,
      housesWithoutFlock: houses.filter((house) => house.flock === null).length,
    },
  };
}
