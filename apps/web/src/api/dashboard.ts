import { api } from "./client";
import type { Farm, House, LatestHouseSensors, PageResponse, SensorReading } from "./types";
import { tempLevel, type TempLevel } from "@/lib/temperature";

export interface HouseStatus extends House {
  temp: number;
  humidity: number;
  nh3: number;
  level: TempLevel;
}

export interface AlertItem {
  id: string;
  houseCode: string;
  severity: "critical" | "attention";
  message: string;
  minutesAgo: number;
  sensorCode: string;
}

export interface MetricItem {
  key: string;
  label: string;
  value: string;
  unit: string;
  delta?: string;
}

export interface ChartPoint {
  time: string;
  temp: number;
  humidity: number;
}

export interface DashboardModel {
  farm: Farm;
  houses: HouseStatus[];
  alerts: AlertItem[];
  metrics: MetricItem[];
  riskScore: number;
  riskTrend: string;
  recommendation: string;
  flockAgeDays: number;
  breed: string;
  series: ChartPoint[];
}

const DEMO_SERIES: ChartPoint[] = [
  { time: "02:00", temp: 24.8, humidity: 71 },
  { time: "04:00", temp: 24.2, humidity: 73 },
  { time: "06:00", temp: 24.6, humidity: 72 },
  { time: "08:00", temp: 25.9, humidity: 69 },
  { time: "10:00", temp: 27.2, humidity: 66 },
  { time: "12:00", temp: 28.4, humidity: 63 },
  { time: "14:00", temp: 29.8, humidity: 60 },
  { time: "16:00", temp: 29.1, humidity: 62 },
  { time: "18:00", temp: 28.0, humidity: 65 },
  { time: "20:00", temp: 26.5, humidity: 68 },
  { time: "22:00", temp: 25.4, humidity: 70 },
  { time: "00:00", temp: 24.9, humidity: 71 },
];

export const DEMO_DASHBOARD: DashboardModel = {
  farm: {
    id: "farm-1",
    code: "FARM_01",
    name: "Trại Đức Hoà",
    address: "Đức Hoà, Long An",
    status: "ACTIVE",
  },
  houses: [
    {
      id: "h-a",
      farmId: "farm-1",
      code: "CHUỒNG A",
      name: "Chuồng A",
      capacity: 2000,
      status: "ACTIVE",
      temp: 25.4,
      humidity: 62,
      nh3: 8,
      level: "normal",
    },
    {
      id: "h-b",
      farmId: "farm-1",
      code: "CHUỒNG B",
      name: "Chuồng B",
      capacity: 2000,
      status: "ACTIVE",
      temp: 29.8,
      humidity: 78,
      nh3: 21,
      level: "attention",
    },
    {
      id: "h-c",
      farmId: "farm-1",
      code: "CHUỒNG C",
      name: "Chuồng C",
      capacity: 1500,
      status: "ACTIVE",
      temp: 27.9,
      humidity: 70,
      nh3: 14,
      level: "attention",
    },
    {
      id: "h-d",
      farmId: "farm-1",
      code: "CHUỒNG D",
      name: "Chuồng D",
      capacity: 1500,
      status: "ACTIVE",
      temp: 21.3,
      humidity: 58,
      nh3: 5,
      level: "cold",
    },
  ],
  alerts: [
    {
      id: "alert-1",
      houseCode: "CHUỒNG B",
      severity: "attention",
      message: "Nhiệt độ 29,8°C vượt ngưỡng chú ý (27°C)",
      minutesAgo: 18,
      sensorCode: "ESP32_POULTRY_01",
    },
  ],
  metrics: [
    { key: "temp", label: "Nhiệt độ trung bình trại", value: "26,1", unit: "°C", delta: "▲ 0,9°C so với hôm qua" },
    { key: "humidity", label: "Độ ẩm trung bình", value: "67", unit: "%", delta: "Ổn định" },
    { key: "nh3", label: "NH₃ cao nhất", value: "21", unit: "ppm", delta: "▲ Chuồng B" },
    { key: "feed", label: "Tồn kho thức ăn", value: "2,4", unit: "ngày", delta: "▼ Đủ cho 2,4 ngày" },
  ],
  riskScore: 72,
  riskTrend: "Trung bình — có xu hướng tăng",
  recommendation:
    "Tăng công suất quạt gió thêm 25% và bật phun sương chu kỳ 10 phút ở Chuồng B để hạ nhiệt về dưới 27°C trong vòng 2 giờ.",
  flockAgeDays: 42,
  breed: "Ross 308",
  series: DEMO_SERIES,
};

export function mapSensorToTemp(sensors: SensorReading[]): number | null {
  const reading = sensors.find((sensor) => sensor.metric === "TEMPERATURE");
  if (!reading) {
    return null;
  }
  const value = Number(reading.value);
  return Number.isFinite(value) ? value : null;
}

export function toHouseStatus(house: House, sensors: SensorReading[]): HouseStatus {
  const find = (metric: SensorReading["metric"]) => {
    const value = Number(sensors.find((sensor) => sensor.metric === metric)?.value);
    return Number.isFinite(value) ? value : 0;
  };
  const temp = find("TEMPERATURE");
  return {
    ...house,
    temp,
    humidity: find("HUMIDITY"),
    nh3: find("NH3"),
    level: tempLevel(temp),
  };
}

export function avg(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export async function fetchLiveDashboard(): Promise<DashboardModel> {
  const farmsPage = await api.get<PageResponse<Farm>>("/farms?page=0&size=100");
  const farm = farmsPage.content[0];
  if (!farm) {
    throw new Error("Trại chưa có trang trại nào");
  }
  const housesPage = await api.get<PageResponse<House>>(
    `/houses?farmId=${encodeURIComponent(farm.id)}&page=0&size=100`,
  );
  if (housesPage.content.length === 0) {
    throw new Error("Trại chưa có chuồng nào");
  }
  const houses = await Promise.all(
    housesPage.content.map(async (house) => {
      const latest = await api.get<LatestHouseSensors>(`/houses/${house.id}/sensors/latest`);
      return toHouseStatus(house, latest.sensors);
    }),
  );

  const temps = houses.map((house) => house.temp).filter((value) => value > 0);
  const humidities = houses.map((house) => house.humidity).filter((value) => value > 0);
  const nh3s = houses.map((house) => house.nh3).filter((value) => value > 0);
  const maxNh3 = nh3s.length > 0 ? Math.max(...nh3s) : 0;
  const formatTemp = (value: number) => value.toFixed(1).replace(".", ",");

  const metrics: MetricItem[] = [
    { key: "temp", label: "Nhiệt độ trung bình trại", value: formatTemp(avg(temps)), unit: "°C" },
    { key: "humidity", label: "Độ ẩm trung bình", value: String(Math.round(avg(humidities))), unit: "%" },
    { key: "nh3", label: "NH₃ cao nhất", value: String(maxNh3), unit: "ppm" },
    { key: "feed", label: "Tồn kho thức ăn", value: "—", unit: "" },
  ];

  const alerts: AlertItem[] = houses
    .filter((house) => house.level === "attention" || house.level === "critical")
    .map((house) => ({
      id: `live-alert-${house.id}`,
      houseCode: house.code,
      severity: house.level === "critical" ? "critical" : "attention",
      message: `Nhiệt độ ${formatTemp(house.temp)}°C ${
        house.level === "critical" ? "vượt ngưỡng nguy hiểm" : "vượt ngưỡng chú ý"
      }`,
      minutesAgo: 0,
      sensorCode: "—",
    }));

  const hasCritical = houses.some((house) => house.level === "critical");
  const hasAttention = houses.some((house) => house.level === "attention");
  const riskScore = hasCritical ? 90 : hasAttention ? 70 : 30;

  return {
    farm,
    houses,
    alerts,
    metrics,
    riskScore,
    riskTrend: hasCritical
      ? "Cao — cần xử lý ngay"
      : hasAttention
        ? "Trung bình — có xu hướng tăng"
        : "Thấp — ổn định",
    recommendation:
      hasCritical || hasAttention
        ? "Tăng công suất quạt gió và bật phun sương ở các chuồng vượt ngưỡng để hạ nhiệt."
        : "Các chỉ số trong ngưỡng an toàn. Tiếp tục theo dõi.",
    flockAgeDays: 0,
    breed: "",
    series: DEMO_SERIES,
  };
}
