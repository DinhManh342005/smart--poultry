import { afterEach, describe, expect, it, vi } from "vitest";
import { setAuthToken } from "./client";
import {
  acceptRecommendation,
  createControlPolicy,
  updateControlPolicy,
  fetchControlMode,
  fetchControlPolicies,
  fetchHouseRecommendations,
  recommendationStatus,
  recommendationSummary,
  rejectRecommendation,
  updateControlMode,
} from "./control";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("control api", () => {
  it("cho phép gửi yêu cầu bật chế độ AUTOMATIC theo chính sách safe state (DEC-015)", async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ success: true, data: { mode: "AUTOMATIC", enabled: true } })));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await updateControlMode("h-a", { mode: "AUTOMATIC", enabled: true });
    expect(res.mode).toBe("AUTOMATIC");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("gọi đúng endpoint chế độ điều khiển, chính sách và đề xuất", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        return Promise.resolve(jsonResponse({ success: true, data: {} }));
      }),
    );

    await fetchControlMode("h-a");
    await updateControlMode("h-a", { mode: "AI_ASSISTED", enabled: true });
    await fetchControlPolicies("h-a");
    await fetchHouseRecommendations("h-a", 20);
    await acceptRecommendation("rec-1", "Duyệt theo dõi");
    await rejectRecommendation("rec-2", "Đang mở cửa");
    await createControlPolicy("h-a", { name: "P1", config: {}, safetyBounds: {}, active: true });
    await updateControlPolicy("h-a", "p1", { name: "P1", config: {}, safetyBounds: {} });

    expect(calls).toEqual([
      "GET /api/v1/houses/h-a/control-mode",
      "PUT /api/v1/houses/h-a/control-mode",
      "GET /api/v1/houses/h-a/control-policies",
      "GET /api/v1/houses/h-a/recommendations?limit=20",
      "POST /api/v1/recommendations/rec-1/accept",
      "POST /api/v1/recommendations/rec-2/reject",
      "POST /api/v1/houses/h-a/control-policies",
      "PUT /api/v1/houses/h-a/control-policies/p1",
    ]);
  });

  it("đọc trạng thái và mô tả đề xuất an toàn khi thiếu trường", () => {
    expect(recommendationStatus({ status: "PENDING_APPROVAL" })).toBe("PENDING_APPROVAL");
    expect(recommendationStatus({ status: "accepted" })).toBe("ACCEPTED");
    expect(recommendationStatus(undefined)).toBe("UNKNOWN");
    expect(recommendationSummary({ summary: "Tăng quạt" })).toBe("Tăng quạt");
    expect(recommendationSummary({ actionCode: "TURN_ON_FAN" })).toBe("TURN_ON_FAN");
    expect(recommendationSummary(undefined)).toBe("Đề xuất điều khiển");
  });
});
