import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeAnomaly, buildDemoForecast, evaluateHouseRisk, forecastEnvironment } from "./ai";
import { setAuthToken } from "./client";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("ai insights api", () => {
  it("gọi đúng 3 endpoint đánh giá rủi ro, dự báo và phát hiện bất thường", async () => {
    const calls: Array<{ url: string; method?: string; body?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push({
          url,
          ...(init?.method ? { method: init.method } : {}),
          ...(typeof init?.body === "string" ? { body: init.body } : {}),
        });
        return Promise.resolve(jsonResponse({ success: true, data: {} }));
      }),
    );

    await evaluateHouseRisk("h-a");
    await forecastEnvironment({ houseId: "h-a", metric: "TEMPERATURE", horizonMinutes: 30 });
    await analyzeAnomaly({ houseId: "h-b", metric: "NH3", sensitivity: 0.9 });

    expect(calls.map((c) => `${c.method ?? "GET"} ${c.url}`)).toEqual([
      "POST /api/v1/ai/risk-evaluation",
      "POST /api/v1/ai/forecast",
      "POST /api/v1/ai/anomaly-analysis",
    ]);
    expect(calls[1]?.body).toContain('"horizonMinutes":30');
    expect(calls[2]?.body).toContain('"metric":"NH3"');
  });

  it("buildDemoForecast sinh đủ chuỗi điểm dự báo theo chân trời", () => {
    const forecast = buildDemoForecast("h-b", "TEMPERATURE", 60);
    expect(forecast.horizonMinutes).toBe(60);
    expect(forecast.forecasts?.length).toBe(6);
    expect(forecast.modelName).toBeTruthy();
  });
});
