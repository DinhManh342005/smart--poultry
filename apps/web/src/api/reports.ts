import { api } from "./client";
import type {
  Flock,
  FlockReport,
  House,
  HouseEnvironmentReport,
  PageResponse,
  SensorReading,
} from "./types";

function buildSeries(metric: SensorReading["metric"], values: number[], unit: string): SensorReading[] {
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

export const DEMO_FLOCK_REPORT: FlockReport = {
  flock: DEMO_FLOCKS[0]!,
  summary: {
    totalFeedKg: "312.4",
    totalWaterL: "640.8",
    totalMortalityCount: 12,
    totalCulledCount: 0,
    survivalRatePercent: "99.4",
  },
  timeline: [],
  events: [],
  feedRecords: [],
  waterRecords: [],
  careRecords: [],
  vaccinations: [],
};

export function environmentReportPath(houseId: string, hours: number, now = Date.now()): string {
  const from = new Date(now - hours * 3_600_000).toISOString();
  const to = new Date(now).toISOString();
  const params = new URLSearchParams({ from, to });
  return `/reports/houses/${houseId}/environment?${params.toString()}`;
}

export function fetchEnvironmentReport(houseId: string, hours: number): Promise<HouseEnvironmentReport> {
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
