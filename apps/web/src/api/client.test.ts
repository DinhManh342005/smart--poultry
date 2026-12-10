import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, api, setAuthToken } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("api client", () => {
  it("bóc vỏ envelope thành công và trả về data", async () => {
    const urls: Array<RequestInfo | URL> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        urls.push(input);
        return Promise.resolve(jsonResponse({ success: true, data: { id: "1", name: "FARM_01" } }));
      }),
    );

    const result = await api.get<{ id: string; name: string }>("/farms");

    expect(result).toEqual({ id: "1", name: "FARM_01" });
    expect(urls[0]).toBe("/api/v1/farms");
  });

  it("gắn Authorization Bearer khi đã đăng nhập", async () => {
    setAuthToken("abc123");
    let capturedUrl: RequestInfo | URL | undefined;
    let capturedHeaders: Headers | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        capturedUrl = input;
        capturedHeaders = new Headers(init?.headers);
        return Promise.resolve(jsonResponse({ success: true, data: [] }));
      }),
    );

    await api.get<unknown[]>("/devices");

    expect(capturedUrl).toBe("/api/v1/devices");
    expect(capturedHeaders?.get("Authorization")).toBe("Bearer abc123");
  });

  it("ném ApiClientError khi backend trả lỗi", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(
            { success: false, error: { code: "RESOURCE_NOT_FOUND", message: "Không tìm thấy" } },
            404,
          ),
        ),
      ),
    );

    await expect(api.get("/farms/123")).rejects.toBeInstanceOf(ApiClientError);
    await expect(api.get("/farms/123")).rejects.toMatchObject({
      status: 404,
      code: "RESOURCE_NOT_FOUND",
    });
  });
});
