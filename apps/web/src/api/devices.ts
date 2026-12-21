import { api } from "./client";
import type {
  CommandCreatedResponse,
  CreateDeviceCommandInput,
  Device,
  DeviceCommandDetail,
  DeviceStatus,
  LatestHouseSensors,
  PageResponse,
  SensorMetric,
  SensorReading,
  UpdateDeviceInput,
} from "./types";

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

function demo(
  entry: Omit<Device, "id" | "createdAt"> & { minutes: number },
  index: number,
): Device {
  return {
    id: `demo-device-${index}`,
    deviceCode: entry.deviceCode,
    deviceType: entry.deviceType,
    protocol: entry.protocol,
    status: entry.status,
    createdAt: minutesAgo(60 * 24 * 30),
    ...(entry.houseId !== undefined ? { houseId: entry.houseId } : {}),
    ...(entry.zoneId !== undefined ? { zoneId: entry.zoneId } : {}),
    ...(entry.firmwareVersion !== undefined ? { firmwareVersion: entry.firmwareVersion } : {}),
    ...(entry.lastSeenAt !== undefined ? { lastSeenAt: entry.lastSeenAt } : {}),
    ...(entry.configuration !== undefined ? { configuration: entry.configuration } : {}),
    ...(entry.updatedAt !== undefined ? { updatedAt: entry.updatedAt } : {}),
  };
}

type DemoDeviceSeed = Omit<Device, "id" | "createdAt"> & { minutes: number };

const DEMO_DEVICE_SEEDS: DemoDeviceSeed[] = [
  {
    minutes: 2,
    houseId: "h-a",
    deviceCode: "ESP32-A-TH-01",
    deviceType: "SENSOR_TEMP_HUM",
    protocol: "MQTT",
    status: "ONLINE",
    firmwareVersion: "1.4.2",
    lastSeenAt: minutesAgo(2),
  },
  {
    minutes: 1,
    houseId: "h-a",
    deviceCode: "ESP32-A-AQ-01",
    deviceType: "SENSOR_AIR_QUALITY",
    protocol: "MQTT",
    status: "ONLINE",
    firmwareVersion: "1.4.2",
    lastSeenAt: minutesAgo(1),
  },
  {
    minutes: 3,
    houseId: "h-a",
    deviceCode: "GATEWAY-A-01",
    deviceType: "GATEWAY",
    protocol: "HTTP",
    status: "ONLINE",
    firmwareVersion: "2.0.1",
    lastSeenAt: minutesAgo(3),
  },
  {
    minutes: 0,
    houseId: "h-b",
    deviceCode: "ESP32-B-TH-01",
    deviceType: "SENSOR_TEMP_HUM",
    protocol: "MQTT",
    status: "ONLINE",
    firmwareVersion: "1.4.1",
    lastSeenAt: minutesAgo(0),
  },
  {
    minutes: 41,
    houseId: "h-b",
    deviceCode: "CAM-B-01",
    deviceType: "CAMERA",
    protocol: "HTTP",
    status: "STALE",
    firmwareVersion: "3.2.0",
    lastSeenAt: minutesAgo(41),
  },
  {
    minutes: 12,
    houseId: "h-b",
    deviceCode: "FAN-B-01",
    deviceType: "ACTUATOR_FAN",
    protocol: "MODBUS",
    status: "OFFLINE",
    firmwareVersion: "1.1.9",
    lastSeenAt: minutesAgo(12),
  },
  {
    minutes: 6,
    houseId: "h-c",
    deviceCode: "HEATER-C-01",
    deviceType: "ACTUATOR_HEATER",
    protocol: "HTTP",
    status: "ONLINE",
    firmwareVersion: "1.0.5",
    lastSeenAt: minutesAgo(6),
  },
  {
    minutes: 95,
    houseId: "h-d",
    deviceCode: "ESP32-D-TH-01",
    deviceType: "SENSOR_TEMP_HUM",
    protocol: "ONEWIRE",
    status: "ERROR",
    firmwareVersion: "0.9.8",
    lastSeenAt: minutesAgo(95),
  },
  {
    minutes: 4,
    houseId: "h-a",
    deviceCode: "FAN-A-01",
    deviceType: "ACTUATOR_FAN",
    protocol: "MODBUS",
    status: "ONLINE",
    firmwareVersion: "1.2.0",
    lastSeenAt: minutesAgo(4),
    configuration: { speedPercent: 55, power: "ON" },
  },
  {
    minutes: 5,
    houseId: "h-a",
    deviceCode: "HEATER-A-01",
    deviceType: "ACTUATOR_HEATER",
    protocol: "HTTP",
    status: "ONLINE",
    firmwareVersion: "1.0.5",
    lastSeenAt: minutesAgo(5),
    configuration: { targetC: 30, power: "ON" },
  },
  {
    minutes: 7,
    houseId: "h-a",
    deviceCode: "LIGHT-A-01",
    deviceType: "ACTUATOR_LIGHT",
    protocol: "MQTT",
    status: "ONLINE",
    firmwareVersion: "1.0.2",
    lastSeenAt: minutesAgo(7),
    configuration: { power: "OFF" },
  },
];

export const DEMO_DEVICES: Device[] = DEMO_DEVICE_SEEDS.map((entry, index) => demo(entry, index));

export const DEMO_HOUSE_NAMES: Record<string, string> = {
  "h-a": "Chuồng A",
  "h-b": "Chuồng B",
  "h-c": "Chuồng C",
  "h-d": "Chuồng D",
};

export function filterDevices(
  devices: Device[],
  filters: { status?: DeviceStatus | ""; houseId?: string },
): Device[] {
  return devices.filter((device) => {
    if (filters.status && device.status !== filters.status) {
      return false;
    }
    if (filters.houseId && device.houseId !== filters.houseId) {
      return false;
    }
    return true;
  });
}

export async function fetchDevices(): Promise<Device[]> {
  const page = await api.get<PageResponse<Device>>("/devices?page=0&size=100");
  return page.content;
}

export function updateDevice(deviceId: string, input: UpdateDeviceInput): Promise<Device> {
  return api.patch<Device>(`/devices/${deviceId}`, input);
}

export function isActuator(device: Pick<Device, "deviceType">): boolean {
  return device.deviceType.startsWith("ACTUATOR_");
}

/** Thiết bị có thể nhận lệnh điều khiển quạt/đèn trực tiếp (bao gồm Gateway ESP32 tích hợp quạt GPIO). */
export function isControllableDevice(device: Pick<Device, "deviceType">): boolean {
  return isActuator(device) || device.deviceType === "GATEWAY";
}

export function fetchLatestHouseSensors(houseId: string): Promise<LatestHouseSensors> {
  return api.get<LatestHouseSensors>(`/houses/${houseId}/sensors/latest`);
}

export function buildSensorHistoryPath(
  houseId: string,
  query: { metric?: SensorMetric; from?: string; to?: string; page?: number; size?: number } = {},
): string {
  const params = new URLSearchParams();
  if (query.metric) params.set("metric", query.metric);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  params.set("page", String(query.page ?? 0));
  params.set("size", String(query.size ?? 50));
  return `/houses/${houseId}/sensors/history?${params.toString()}`;
}

export function fetchHouseSensorHistory(
  houseId: string,
  query: { metric?: SensorMetric; from?: string; to?: string; page?: number; size?: number } = {},
): Promise<PageResponse<SensorReading>> {
  return api.get<PageResponse<SensorReading>>(buildSensorHistoryPath(houseId, query));
}

/** Gửi lệnh tới thiết bị chấp hành. AUTOMATIC bị chặn ở client theo DEC-015. */
export function sendDeviceCommand(
  deviceId: string,
  input:
    | CreateDeviceCommandInput
    | (Omit<CreateDeviceCommandInput, "sourceMode"> & { sourceMode: string }),
): Promise<CommandCreatedResponse> {
  if (input.sourceMode !== "MANUAL" && input.sourceMode !== "AI_ASSISTED") {
    return Promise.reject(
      new Error(
        "Lệnh nguồn Tự động (AUTOMATIC) bị khoá theo DEC-015; chỉ MANUAL hoặc AI_ASSISTED.",
      ),
    );
  }
  return api.post<CommandCreatedResponse>(`/devices/${deviceId}/commands`, input);
}

export async function fetchDeviceCommands(
  deviceId: string,
  page = 0,
  size = 20,
): Promise<DeviceCommandDetail[]> {
  const res = await api.get<PageResponse<DeviceCommandDetail>>(
    `/devices/${deviceId}/commands?page=${page}&size=${size}`,
  );
  return res.content;
}

export async function registerDevice(input: {
  houseId: string;
  deviceCode: string;
  deviceType: Device["deviceType"];
  protocol: Device["protocol"];
}): Promise<Device> {
  return api.post<Device>("/devices", input);
}
