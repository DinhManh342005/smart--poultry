import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  addDailyRecord,
  addFlockEvent,
  buildFlocksQuery,
  completeFlock,
  createFlock,
  DEMO_FLOCK_LIST,
  fetchFlocks,
  filterFlocks,
  survivalRatePercent,
  updateFlock,
} from "./flocks";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("flocks api", () => {
  it("dựng query bỏ tham số rỗng", () => {
    expect(buildFlocksQuery({})).toBe("/flocks");
    expect(buildFlocksQuery({ status: "ACTIVE", houseId: "h-a", page: 0, size: 50 })).toBe(
      "/flocks?houseId=h-a&status=ACTIVE&page=0&size=50",
    );
  });

  it("lọc danh sách đàn theo trạng thái và chuồng không đổi mảng gốc", () => {
    const total = DEMO_FLOCK_LIST.length;
    const active = filterFlocks(DEMO_FLOCK_LIST, { status: "ACTIVE" });
    expect(active.length).toBeGreaterThan(0);
    expect(active.every((flock) => flock.status === "ACTIVE")).toBe(true);

    const houseB = filterFlocks(DEMO_FLOCK_LIST, { houseId: "h-b" });
    expect(houseB.every((flock) => flock.houseId === "h-b")).toBe(true);
    expect(DEMO_FLOCK_LIST.length).toBe(total);
  });

  it("tính tỷ lệ sống an toàn khi initialCount bằng 0", () => {
    expect(survivalRatePercent({ initialCount: 0, currentCount: 0 })).toBeNull();
    expect(survivalRatePercent({ initialCount: 2000, currentCount: 1988 })).toBeCloseTo(99.4, 2);
  });

  it("gọi đúng endpoint lấy danh sách và tạo đàn", async () => {
    const calls: Array<{ url: RequestInfo | URL; method?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: input, ...(init?.method ? { method: init.method } : {}) });
        if (init?.method === "POST") {
          return Promise.resolve(jsonResponse({ success: true, data: DEMO_FLOCK_LIST[0] }));
        }
        return Promise.resolve(jsonResponse({ success: true, data: { content: DEMO_FLOCK_LIST } }));
      }),
    );

    const list = await fetchFlocks({ status: "ACTIVE", page: 0, size: 20 });
    expect(list.length).toBe(DEMO_FLOCK_LIST.length);
    expect(calls[0]?.url).toBe("/api/v1/flocks?status=ACTIVE&page=0&size=20");

    await createFlock({
      houseId: "h-a",
      code: "DAN-TEST-01",
      startDate: "2026-12-10",
      initialCount: 1000,
    });
    expect(calls[1]?.url).toBe("/api/v1/flocks");
    expect(calls[1]?.method).toBe("POST");
  });

  it("gọi đúng endpoint ghi nhật ký, sự kiện và hoàn thành đàn", async () => {
    const urls: Array<{ url: string; method?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        urls.push({ url, ...(init?.method ? { method: init.method } : {}) });
        return Promise.resolve(jsonResponse({ success: true, data: { id: "ok" } }));
      }),
    );

    await addDailyRecord("f1", { recordDate: "2026-12-12", mortalityCount: 1 });
    await addFlockEvent("f1", {
      eventType: "VACCINATION",
      quantity: 1000,
      occurredAt: "2026-12-12T08:00:00Z",
    });
    await updateFlock("f1", { breedType: "Cobb 500", notes: "Đổi cám vỗ béo" });
    await completeFlock("f1");

    expect(urls.map((c) => `${c.method ?? "GET"} ${c.url}`)).toEqual([
      "POST /api/v1/flocks/f1/daily-records",
      "POST /api/v1/flocks/f1/events",
      "PATCH /api/v1/flocks/f1",
      "POST /api/v1/flocks/f1/complete",
    ]);
  });
});
