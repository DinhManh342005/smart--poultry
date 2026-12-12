import { describe, expect, it } from "vitest";
import { DEMO_DEVICES, filterDevices } from "./devices";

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
});
