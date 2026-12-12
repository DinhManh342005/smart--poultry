import { afterEach, describe, expect, it, vi } from "vitest";
import { acknowledgeAlert, buildAlertQuery, fetchAlerts } from "./alerts";
import { setAuthToken } from "./client";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("alert api", () => {
  it("dựng query bỏ tham số rỗng", () => {
    expect(buildAlertQuery({})).toBe("/alerts");
    expect(buildAlertQuery({ status: "OPEN", page: 0, size: 100 })).toBe(
      "/alerts?status=OPEN&page=0&size=100",
    );
  });

  it("gọi đúng endpoint danh sách", async () => {
    let url: RequestInfo | URL | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        url = input;
        return Promise.resolve(jsonResponse({ success: true, data: { content: [] } }));
      }),
    );

    await fetchAlerts({ status: "OPEN", severity: "CRITICAL" });

    expect(url).toBe("/api/v1/alerts?status=OPEN&severity=CRITICAL");
  });

  it("xác nhận cảnh báo bằng POST", async () => {
    let init: RequestInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, options?: RequestInit) => {
        init = options;
        return Promise.resolve(jsonResponse({ success: true, data: { id: "a1" } }));
      }),
    );

    const alert = await acknowledgeAlert("a1");

    expect(alert.id).toBe("a1");
    expect(init?.method).toBe("POST");
  });
});
