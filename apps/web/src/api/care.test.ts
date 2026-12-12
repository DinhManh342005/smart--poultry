import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addFeedRecord,
  addVaccination,
  addWaterRecord,
  completeCareSchedule,
  createCareSchedule,
  fetchFeedTypes,
  sumAmounts,
} from "./care";
import { setAuthToken } from "./client";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("care api", () => {
  it("cộng tổng lượng thức ăn/nước an toàn với cả string và number", () => {
    expect(sumAmounts([{ amount: "72.5" }, { amount: 68 }, { amount: "invalid" }])).toBeCloseTo(
      140.5,
      2,
    );
    expect(sumAmounts([])).toBe(0);
  });

  it("gọi đúng endpoint thức ăn, nước, lịch chăm sóc và tiêm phòng", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }),
    );

    await fetchFeedTypes(true);
    await addFeedRecord("f1", { recordDate: "2026-12-12", amount: 75.5, unit: "kg" });
    await addWaterRecord("f1", { recordDate: "2026-12-12", amount: 150, unit: "L" });
    await createCareSchedule("f1", {
      title: "Đảo trấu",
      type: "CLEANING",
      scheduledAt: "2026-12-12T10:00:00Z",
    });
    await completeCareSchedule("s1", {
      completedAt: "2026-12-12T10:15:00Z",
      result: "SUCCESS",
    });
    await addVaccination("f1", {
      vaccineName: "Gumboro",
      administeredAt: "2026-12-12T08:00:00Z",
      route: "EYE_DROP",
    });

    expect(calls).toEqual([
      "GET /api/v1/feed-types?activeOnly=true",
      "POST /api/v1/flocks/f1/feed-records",
      "POST /api/v1/flocks/f1/water-records",
      "POST /api/v1/flocks/f1/care-schedules",
      "POST /api/v1/care-schedules/s1/records",
      "POST /api/v1/flocks/f1/vaccinations",
    ]);
  });
});
