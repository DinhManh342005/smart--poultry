import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  buildHousesQuery,
  createFarm,
  createHouse,
  DEMO_FARMS,
  DEMO_HOUSES,
  fetchFarms,
  fetchHouses,
  fetchHouseThresholds,
  updateFarm,
  updateHouse,
  upsertHouseThresholds,
} from "./farms";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("farms & houses api", () => {
  it("dựng query danh sách chuồng đúng tham số", () => {
    expect(buildHousesQuery({})).toBe("/houses");
    expect(buildHousesQuery({ farmId: "f-1", status: "ACTIVE", page: 0, size: 50 })).toBe(
      "/houses?farmId=f-1&status=ACTIVE&page=0&size=50",
    );
  });

  it("gọi đúng endpoint CRUD trang trại và chuồng", async () => {
    const calls: Array<{ url: string; method: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push({ url, method: init?.method ?? "GET" });
        if (url.includes("/farms?") || url.includes("/houses?")) {
          return Promise.resolve(jsonResponse({ success: true, data: { content: [] } }));
        }
        return Promise.resolve(
          jsonResponse({ success: true, data: DEMO_FARMS[0] ?? DEMO_HOUSES[0] }),
        );
      }),
    );

    await fetchFarms();
    await createFarm({ code: "F02", name: "Trại 2" });
    await updateFarm("f-1", { name: "Trang trại Gia cầm Mới" });
    await fetchHouses({ farmId: "f-1", page: 0, size: 20 });
    await createHouse({ farmId: "f-1", code: "E", name: "Chuồng E", capacity: 1600 });
    await updateHouse("h-a", { capacity: 2200, status: "ACTIVE" });

    expect(calls).toEqual([
      { url: "/api/v1/farms?page=0&size=100", method: "GET" },
      { url: "/api/v1/farms", method: "POST" },
      { url: "/api/v1/farms/f-1", method: "PATCH" },
      { url: "/api/v1/houses?farmId=f-1&page=0&size=20", method: "GET" },
      { url: "/api/v1/houses", method: "POST" },
      { url: "/api/v1/houses/h-a", method: "PATCH" },
    ]);
  });

  it("đọc và lưu ngưỡng cảnh báo theo chuồng, chặn danh sách rỗng", async () => {
    await expect(upsertHouseThresholds("h-a", [])).rejects.toThrow(/không được để trống/);

    const calls: Array<{ url: string; method: string; body?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push({
          url,
          method: init?.method ?? "GET",
          ...(typeof init?.body === "string" ? { body: init.body } : {}),
        });
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }),
    );

    await fetchHouseThresholds("h-a");
    await upsertHouseThresholds("h-a", [
      { metric: "TEMPERATURE", minNormal: 24, maxNormal: 28, unit: "°C" },
    ]);

    expect(calls[0]).toEqual({ url: "/api/v1/houses/h-a/thresholds", method: "GET" });
    expect(calls[1]?.url).toBe("/api/v1/houses/h-a/thresholds");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.body).toContain('"unit":"°C"');
  });
});
