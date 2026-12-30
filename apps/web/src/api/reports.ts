import { api } from "./client";
import type {
  ControlHistoryReport,
  Flock,
  FlockReport,
  House,
  HouseEnvironmentReport,
  PageResponse,
  SensorReading,
} from "./types";

function buildSeries(
  metric: SensorReading["metric"],
  values: number[],
  unit: string,
): SensorReading[] {
  return values.map((value, index) => ({
    id: `demo-${metric}-${index}`,
    deviceId: "demo-device",
    houseId: "h-a",
    metric,
    value: value.toFixed(1),
    unit,
    measuredAt: new Date(Date.now() - (values.length - index) * 2 * 3600_000).toISOString(),
    qualityStatus: "GOOD",
    sourceType: "SIMULATED",
  }));
}

const DEMO_TEMPS = [24.2, 24.0, 23.9, 24.4, 25.6, 27.1, 28.6, 29.4, 29.8, 29.1, 27.6, 25.9];
const DEMO_HUMIDITY = [72, 71, 70, 68, 66, 64, 62, 60, 58, 60, 63, 66];
const DEMO_NH3 = [4, 4, 5, 5, 6, 7, 8, 9, 10, 9, 8, 7];

export const DEMO_ENVIRONMENT: HouseEnvironmentReport = {
  house: {
    id: "h-a",
    farmId: "f-1",
    code: "A",
    name: "Chuồng A",
    capacity: 2000,
    status: "ACTIVE",
  },
  metrics: [
    {
      metric: "TEMPERATURE",
      unit: "°C",
      sampleCount: DEMO_TEMPS.length,
      minValue: "23.9",
      maxValue: "29.8",
      avgValue: "26.1",
      latestValue: "24.2",
      series: buildSeries("TEMPERATURE", DEMO_TEMPS, "°C"),
    },
    {
      metric: "HUMIDITY",
      unit: "%",
      sampleCount: DEMO_HUMIDITY.length,
      minValue: "58",
      maxValue: "72",
      avgValue: "67",
      latestValue: "72",
      series: buildSeries("HUMIDITY", DEMO_HUMIDITY, "%"),
    },
    {
      metric: "NH3",
      unit: "ppm",
      sampleCount: DEMO_NH3.length,
      minValue: "4",
      maxValue: "10",
      avgValue: "7",
      latestValue: "4",
      series: buildSeries("NH3", DEMO_NH3, "ppm"),
    },
  ],
};

export const DEMO_FLOCKS: Flock[] = [
  {
    id: "demo-flock-a",
    houseId: "h-a",
    code: "DAN-A-1225",
    breedType: "Ross 308",
    startDate: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    initialCount: 2000,
    currentCount: 1988,
    ageInDays: 12,
    developmentStage: "BROODING",
    status: "ACTIVE",
  },
  {
    id: "demo-flock-b",
    houseId: "h-b",
    code: "DAN-B-1216",
    breedType: "Ross 308",
    startDate: new Date(Date.now() - 21 * 86_400_000).toISOString(),
    initialCount: 2000,
    currentCount: 1965,
    ageInDays: 21,
    developmentStage: "GROWING",
    status: "ACTIVE",
  },
];

function daysAgoDate(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export const DEMO_FLOCK_REPORT: FlockReport = {
  flock: DEMO_FLOCKS[0]!,
  summary: {
    totalFeedKg: "312.4",
    totalWaterL: "640.8",
    totalMortalityCount: 12,
    totalCulledCount: 0,
    survivalRatePercent: "99.4",
  },
  timeline: [
    {
      id: "demo-dr-4",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(0),
      ageInDays: 12,
      currentCount: 1988,
      averageWeight: "0.34",
      feedAmount: "36.5",
      waterAmount: "74.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-3",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(1),
      ageInDays: 11,
      currentCount: 1989,
      averageWeight: "0.31",
      feedAmount: "34.2",
      waterAmount: "70.5",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-2",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(2),
      ageInDays: 10,
      currentCount: 1991,
      averageWeight: "0.28",
      feedAmount: "31.8",
      waterAmount: "66.0",
      mortalityCount: 1,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
    {
      id: "demo-dr-1",
      flockId: "demo-flock-a",
      recordDate: daysAgoDate(3),
      ageInDays: 9,
      currentCount: 1992,
      averageWeight: "0.25",
      feedAmount: "29.4",
      waterAmount: "61.2",
      mortalityCount: 2,
      cullCount: 0,
      sourceType: "SIMULATED",
    },
  ],
  events: [],
  feedRecords: [],
  waterRecords: [],
  careRecords: [],
  vaccinations: [
    {
      id: "demo-vac-1",
      flockId: "demo-flock-a",
      vaccineName: "Newcastle + IB (lần 1)",
      vaccineType: "LIVE",
      administeredAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
      dosage: "1 liều / con",
      route: "EYE_DROP",
      administeredBy: "Nguyễn Văn A",
    },
    {
      id: "demo-vac-2",
      flockId: "demo-flock-a",
      vaccineName: "Gumboro IBD (mũi 1)",
      vaccineType: "LIVE",
      administeredAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      dosage: "1 liều / con",
      route: "DRINKING_WATER",
      administeredBy: "Trần Thị B",
    },
  ],
};

export function environmentReportPath(houseId: string, hours: number, now = Date.now()): string {
  const from = new Date(now - hours * 3_600_000).toISOString();
  const to = new Date(now).toISOString();
  const params = new URLSearchParams({ from, to });
  return `/reports/houses/${houseId}/environment?${params.toString()}`;
}

export function fetchEnvironmentReport(
  houseId: string,
  hours: number,
): Promise<HouseEnvironmentReport> {
  return api.get<HouseEnvironmentReport>(environmentReportPath(houseId, hours));
}

export function fetchFlockReport(flockId: string): Promise<FlockReport> {
  return api.get<FlockReport>(`/reports/flocks/${flockId}`);
}

export function fetchHouses(): Promise<PageResponse<House>> {
  return api.get<PageResponse<House>>("/houses?page=0&size=100");
}

export function fetchActiveFlocks(): Promise<PageResponse<Flock>> {
  return api.get<PageResponse<Flock>>("/flocks?status=ACTIVE&page=0&size=100");
}

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEMO_CONTROL_HISTORY: ControlHistoryReport = {
  commands: {
    content: [
      {
        commandId: "demo-cmd-01",
        deviceId: "demo-device-5",
        commandType: "SET_SPEED",
        desiredState: { speedPercent: 70 },
        sourceMode: "AUTOMATIC",
        status: "ACKNOWLEDGED",
        issuedAt: minutesAgo(18),
        acknowledgedAt: minutesAgo(17),
      },
      {
        commandId: "demo-cmd-02",
        deviceId: "demo-device-6",
        commandType: "TURN_ON",
        desiredState: { targetC: 32 },
        sourceMode: "MANUAL",
        actorId: "demo",
        status: "SENT",
        issuedAt: minutesAgo(52),
      },
      {
        commandId: "demo-cmd-03",
        deviceId: "demo-device-5",
        commandType: "TURN_OFF",
        sourceMode: "MANUAL",
        actorId: "demo",
        status: "FAILED",
        issuedAt: minutesAgo(130),
        failureReason: "Thiết bị không phản hồi sau 30 giây",
      },
    ],
    page: 0,
    size: 20,
    totalElements: 3,
    totalPages: 1,
  },
  decisions: [
    {
      id: "demo-decision-01",
      houseId: "h-a",
      mode: "AUTOMATIC",
      triggerType: "THRESHOLD",
      executed: true,
      commandId: "demo-cmd-01",
      createdAt: minutesAgo(18),
    },
    {
      id: "demo-decision-02",
      houseId: "h-d",
      mode: "AI_ASSISTED",
      triggerType: "ANOMALY",
      executed: false,
      createdAt: minutesAgo(240),
    },
  ],
};

export function fetchControlHistory(houseId?: string): Promise<ControlHistoryReport> {
  const params = new URLSearchParams({ page: "0", size: "50" });
  if (houseId) {
    params.set("houseId", houseId);
  }
  return api.get<ControlHistoryReport>(`/reports/control-history?${params.toString()}`);
}

function escapeCsvCell(cell: string | number | null | undefined): string {
  if (cell === null || cell === undefined) {
    return "";
  }
  const text = String(cell);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Tạo nội dung CSV chuẩn UTF-8 BOM để Excel hiển thị đúng dấu tiếng Việt. */
export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}`;
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof document === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
