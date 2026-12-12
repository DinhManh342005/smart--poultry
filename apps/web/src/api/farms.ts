import type { Farm, House, HouseOverview, HouseThreshold, LatestHouseSensors } from "./types";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEMO_FARMS: Farm[] = [
  {
    id: "f-1",
    code: "TR-DUCHOA",
    name: "Trại Đức Hoà",
    address: "Đức Hoà, Long An",
    status: "ACTIVE",
  },
];

export const DEMO_HOUSES: House[] = [
  {
    id: "h-a",
    farmId: "f-1",
    farmCode: "TR-DUCHOA",
    farmName: "Trại Đức Hoà",
    code: "A",
    name: "Chuồng A",
    capacity: 2000,
    orientation: "EAST_WEST",
    status: "ACTIVE",
  },
  {
    id: "h-b",
    farmId: "f-1",
    farmCode: "TR-DUCHOA",
    farmName: "Trại Đức Hoà",
    code: "B",
    name: "Chuồng B",
    capacity: 2000,
    orientation: "EAST_WEST",
    status: "ACTIVE",
  },
  {
    id: "h-c",
    farmId: "f-1",
    farmCode: "TR-DUCHOA",
    farmName: "Trại Đức Hoà",
    code: "C",
    name: "Chuồng C",
    capacity: 1500,
    orientation: "NORTH_SOUTH",
    status: "ACTIVE",
  },
  {
    id: "h-d",
    farmId: "f-1",
    farmCode: "TR-DUCHOA",
    farmName: "Trại Đức Hoà",
    code: "D",
    name: "Chuồng D",
    capacity: 1800,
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
        minAttention: "15",
        maxAttention: "25",
        minCritical: "25",
        maxCritical: "35",
        unit: "ppm",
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
