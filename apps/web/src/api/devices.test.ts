import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  buildSensorHistoryPath,
  DEMO_DEVICES,
  fetchDeviceCommands,
  fetchHouseSensorHistory,
  fetchLatestHouseSensors,
  filterDevices,
  isActuator,
  sendDeviceCommand,
  updateDevice,
} from "./devices";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("filterDevices", () => {
  it("filters theo trạng thái", () => {
    const online = filterDevices(DEMO_DEVICES, { status: "ONLINE" });
    expect(online.length).toBeGreaterThan(0);
    expect(online.every((device) => device.status === "ONLINE")).toBe(true);
  });

  it("filters theo chuồng và không đổi danh sách gốc", () => {
    const total = DEMO_DEVICES.length;
    const houseB = filterDevices(DEMO_DEVICES, { houseId: "h-b" });
    expect(houseB.every((device) => device.houseId === "h-b")).toBe(true);
    expect(DEMO_DEVICES.length).toBe(total);
  });

  it("nhận diện thiết bị chấp hành", () => {
    expect(isActuator({ deviceType: "ACTUATOR_FAN" })).toBe(true);
    expect(isActuator({ deviceType: "SENSOR_TEMP_HUM" })).toBe(false);
  });
});

describe("device & sensor api", () => {
  it("dựng đường dẫn lịch sử cảm biến", () => {
    expect(buildSensorHistoryPath("h-a", { metric: "TEMPERATURE", size: 100 })).toBe(
      "/houses/h-a/sensors/history?metric=TEMPERATURE&page=0&size=100",
    );
  });

  it("chặn lệnh AUTOMATIC phía client theo DEC-015", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await expect(
      sendDeviceCommand("d1", { commandType: "TURN_ON", sourceMode: "AUTOMATIC" }),
    ).rejects.toThrow(/DEC-015/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("gọi đúng endpoint thiết bị, cảm biến và lệnh", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        return Promise.resolve(jsonResponse({ success: true, data: { content: [], sensors: [] } }));
      }),
    );

    await updateDevice("d1", { status: "MAINTENANCE" });
    await fetchLatestHouseSensors("h-a");
    await fetchHouseSensorHistory("h-a", { metric: "HUMIDITY" });
    await sendDeviceCommand("d1", {
      commandType: "SET_SPEED",
      desiredState: { speedPercent: 70 },
      sourceMode: "MANUAL",
    });
    await fetchDeviceCommands("d1");

    expect(calls).toEqual([
      "PATCH /api/v1/devices/d1",
      "GET /api/v1/houses/h-a/sensors/latest",
      "GET /api/v1/houses/h-a/sensors/history?metric=HUMIDITY&page=0&size=50",
      "POST /api/v1/devices/d1/commands",
      "GET /api/v1/devices/d1/commands?page=0&size=20",
    ]);
  });
});
