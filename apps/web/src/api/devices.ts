import { api } from "./client";
import type { Device, DeviceStatus, PageResponse } from "./types";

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

export async function registerDevice(input: {
  houseId: string;
  deviceCode: string;
  deviceType: Device["deviceType"];
  protocol: Device["protocol"];
}): Promise<Device> {
  return api.post<Device>("/devices", input);
}
