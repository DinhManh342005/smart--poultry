import { api } from "./client";
import type {
  CreateFarmInput,
  CreateHouseInput,
  Farm,
  House,
  HouseOverview,
  HouseStatus,
  HouseThreshold,
  LatestHouseSensors,
  PageResponse,
  UpdateFarmInput,
  UpdateHouseInput,
  UpsertHouseThresholdInput,
} from "./types";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEMO_FARMS: Farm[] = [
  {
    id: "f-1",
    code: "FARM-SP01",
    name: "Trang trại Gia cầm Thông minh",
    address: "Khu Nông nghiệp Công nghệ cao",
    latitude: "10.8792",
    longitude: "106.4158",
    status: "ACTIVE",
  },
];

export const DEMO_HOUSES: House[] = [
  {
    id: "h-a",
    farmId: "f-1",
    farmCode: "FARM-SP01",
    farmName: "Trang trại Gia cầm Thông minh",
    code: "A",
    name: "Chuồng A — Khu Úm",
    capacity: 2000,
    areaSqm: "1200",
    lengthM: "80",
    widthM: "15",
    heightM: "3.8",
    orientation: "EAST_WEST",
    status: "ACTIVE",
  },
  {
    id: "h-b",
    farmId: "f-1",
    farmCode: "FARM-SP01",
    farmName: "Trang trại Gia cầm Thông minh",
    code: "B",
    name: "Chuồng B — Khu Sinh trưởng",
    capacity: 2000,
    areaSqm: "1200",
    lengthM: "80",
    widthM: "15",
    heightM: "3.8",
    orientation: "EAST_WEST",
    status: "ACTIVE",
  },
  {
    id: "h-c",
    farmId: "f-1",
    farmCode: "FARM-SP01",
    farmName: "Trang trại Gia cầm Thông minh",
    code: "C",
    name: "Chuồng C — Khu Vỗ béo",
    capacity: 1500,
    areaSqm: "960",
    lengthM: "64",
    widthM: "15",
    heightM: "3.6",
    orientation: "NORTH_SOUTH",
    status: "ACTIVE",
  },
  {
    id: "h-d",
    farmId: "f-1",
    farmCode: "FARM-SP01",
    farmName: "Trang trại Gia cầm Thông minh",
    code: "D",
    name: "Chuồng D — Cách ly & Vệ sinh",
    capacity: 1800,
    areaSqm: "1080",
    lengthM: "72",
    widthM: "15",
    heightM: "3.6",
    orientation: "NORTH_SOUTH",
    status: "EMPTY",
  },
];

export function buildDemoHouseDetail(houseId: string): {
  overview: HouseOverview;
  thresholds: HouseThreshold[];
  latest: LatestHouseSensors;
} {
  const house = DEMO_HOUSES.find((item) => item.id === houseId) ?? DEMO_HOUSES[0]!;
  const readingsByHouse: Record<
    string,
    { temp: string; hum: string; nh3: string; alerts: number; flocks: number }
  > = {
    "h-a": { temp: "25.4", hum: "62", nh3: "8", alerts: 0, flocks: 1 },
    "h-b": { temp: "29.8", hum: "78", nh3: "21", alerts: 1, flocks: 1 },
    "h-c": { temp: "27.9", hum: "70", nh3: "14", alerts: 0, flocks: 1 },
    "h-d": { temp: "21.3", hum: "58", nh3: "5", alerts: 1, flocks: 0 },
  };
  const sample = readingsByHouse[house.id] ?? readingsByHouse["h-a"]!;

  return {
    overview: {
      house,
      deviceCount: 2,
      flockCount: sample.flocks,
      openAlertCount: sample.alerts,
    },
    thresholds: [
      {
        id: `demo-th-t-${house.id}`,
        houseId: house.id,
        metric: "TEMPERATURE",
        minNormal: "24",
        maxNormal: "28",
        minAttention: "22",
        maxAttention: "30",
        minCritical: "18",
        maxCritical: "33",
        unit: "°C",
      },
      {
        id: `demo-th-h-${house.id}`,
        houseId: house.id,
        metric: "HUMIDITY",
        minNormal: "55",
        maxNormal: "72",
        minAttention: "45",
        maxAttention: "80",
        minCritical: "35",
        maxCritical: "90",
        unit: "%",
      },
      {
        id: `demo-th-n-${house.id}`,
        houseId: house.id,
        metric: "NH3",
        minNormal: "0",
        maxNormal: "15",
        minAttention: "0",
        maxAttention: "25",
        minCritical: "0",
        maxCritical: "35",
        unit: "ppm",
      },
      {
        id: `demo-th-l-${house.id}`,
        houseId: house.id,
        metric: "LIGHT_INTENSITY",
        minNormal: "15",
        maxNormal: "35",
        minAttention: "5",
        maxAttention: "60",
        minCritical: "0",
        maxCritical: "90",
        unit: "lux",
      },
    ],
    latest: {
      houseId: house.id,
      sensors: [
        {
          id: `demo-s-t-${house.id}`,
          deviceId: `demo-dev-${house.id}`,
          deviceCode: `IOT-${house.code}-TH`,
          houseId: house.id,
          metric: "TEMPERATURE",
          value: sample.temp,
          unit: "°C",
          measuredAt: minutesAgo(2),
          qualityStatus: "GOOD",
          sourceType: "SIMULATED",
        },
        {
          id: `demo-s-h-${house.id}`,
          deviceId: `demo-dev-${house.id}`,
          deviceCode: `IOT-${house.code}-TH`,
          houseId: house.id,
          metric: "HUMIDITY",
          value: sample.hum,
          unit: "%",
          measuredAt: minutesAgo(2),
          qualityStatus: "GOOD",
          sourceType: "SIMULATED",
        },
        {
          id: `demo-s-n-${house.id}`,
          deviceId: `demo-dev-aq-${house.id}`,
          deviceCode: `IOT-${house.code}-AQ`,
          houseId: house.id,
          metric: "NH3",
          value: sample.nh3,
          unit: "ppm",
          measuredAt: minutesAgo(3),
          qualityStatus: house.id === "h-d" ? "STALE" : "GOOD",
          sourceType: "SIMULATED",
        },
      ],
    },
  };
}

export async function fetchFarms(page = 0, size = 100): Promise<Farm[]> {
  const res = await api.get<PageResponse<Farm>>(`/farms?page=${page}&size=${size}`);
  return res.content;
}

export function createFarm(input: CreateFarmInput): Promise<Farm> {
  return api.post<Farm>("/farms", input);
}

export function updateFarm(farmId: string, input: UpdateFarmInput): Promise<Farm> {
  return api.patch<Farm>(`/farms/${farmId}`, input);
}

export function buildHousesQuery(
  filter: {
    farmId?: string;
    status?: HouseStatus | "";
    page?: number;
    size?: number;
  } = {},
): string {
  const params = new URLSearchParams();
  if (filter.farmId) params.set("farmId", filter.farmId);
  if (filter.status) params.set("status", filter.status);
  if (filter.page !== undefined) params.set("page", String(filter.page));
  if (filter.size !== undefined) params.set("size", String(filter.size));
  const search = params.toString();
  return search ? `/houses?${search}` : "/houses";
}

export async function fetchHouses(
  filter: {
    farmId?: string;
    status?: HouseStatus | "";
    page?: number;
    size?: number;
  } = { page: 0, size: 100 },
): Promise<House[]> {
  const res = await api.get<PageResponse<House>>(buildHousesQuery(filter));
  return res.content;
}

export function createHouse(input: CreateHouseInput): Promise<House> {
  return api.post<House>("/houses", input);
}

export function updateHouse(houseId: string, input: UpdateHouseInput): Promise<House> {
  return api.patch<House>(`/houses/${houseId}`, input);
}

export function fetchHouseThresholds(houseId: string): Promise<HouseThreshold[]> {
  return api.get<HouseThreshold[]>(`/houses/${houseId}/thresholds`);
}

export function upsertHouseThresholds(
  houseId: string,
  thresholds: UpsertHouseThresholdInput[],
): Promise<HouseThreshold[]> {
  if (thresholds.length === 0) {
    return Promise.reject(new Error("Danh sách ngưỡng cấu hình không được để trống."));
  }
  return api.put<HouseThreshold[]>(`/houses/${houseId}/thresholds`, thresholds);
}
