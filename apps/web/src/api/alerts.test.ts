import { afterEach, describe, expect, it, vi } from "vitest";
import {
  acknowledgeAlert,
  buildAlertQuery,
  fetchAlerts,
  getDemoAlerts,
  mutateDemoAlertStatus,
  resetDemoAlerts,
  updateAlertStatus,
} from "./alerts";
import { setAuthToken } from "./client";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  resetDemoAlerts();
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

  it("chuyển trạng thái cảnh báo qua POST /alerts/:id/status", async () => {
    let url: RequestInfo | URL | undefined;
    let bodyText: string | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, options?: RequestInit) => {
        url = input;
        bodyText = typeof options?.body === "string" ? options.body : undefined;
        return Promise.resolve(
          jsonResponse({ success: true, data: { id: "a1", status: "RESOLVED" } }),
        );
      }),
    );

    const updated = await updateAlertStatus("a1", "RESOLVED");

    expect(url).toBe("/api/v1/alerts/a1/status");
    expect(bodyText).toBe(JSON.stringify({ status: "RESOLVED" }));
    expect(updated.status).toBe("RESOLVED");
  });

  it("cập nhật trạng thái cảnh báo trong bộ nhớ demo", () => {
    const before = getDemoAlerts().find((item) => item.id === "demo-alert-1");
    expect(before?.status).toBe("OPEN");

    const updated = mutateDemoAlertStatus("demo-alert-1", "ACKNOWLEDGED");
    expect(updated?.status).toBe("ACKNOWLEDGED");
    expect(getDemoAlerts().find((item) => item.id === "demo-alert-1")?.status).toBe(
      "ACKNOWLEDGED",
    );
  });
});
