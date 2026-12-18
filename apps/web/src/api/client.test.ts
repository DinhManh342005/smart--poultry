import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, api, setAuthToken, setUnauthorizedHandler } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  setAuthToken(null);
  setUnauthorizedHandler(null);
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

  it("ném ApiClientError kèm chi tiết lỗi từng trường từ error.details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(
            {
              success: false,
              error: {
                code: "VALIDATION_ERROR",
                message: "Request validation failed",
                details: [
                  { field: "houseId", issue: "must not be blank" },
                  { field: "initialCount", issue: "must be greater than or equal to 1" },
                ],
              },
            },
            400,
          ),
        ),
      ),
    );

    try {
      await api.post("/flocks", {});
      expect.unreachable("phải ném ApiClientError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.status).toBe(400);
      expect(apiErr.code).toBe("VALIDATION_ERROR");
      expect(apiErr.details).toHaveLength(2);
      expect(apiErr.message).toContain("Chuồng: must not be blank");
      expect(apiErr.message).toContain("Số lượng ban đầu: must be greater than or equal to 1");
    }
  });

  it("tự gọi unauthorizedHandler 1 lần khi 401 và chặn spam request tiếp theo", async () => {
    setAuthToken("expired-jwt");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const fetchMock = vi.fn(() =>
      Promise.resolve(
        jsonResponse(
          { success: false, error: { code: "UNAUTHENTICATED", message: "Token expired" } },
          401,
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(api.get("/farms")).rejects.toMatchObject({ status: 401 });
    // Request kế tiếp phải bị chặn trước khi gọi mạng để không spam 401
    await expect(api.get("/houses")).rejects.toMatchObject({ status: 401 });
    await expect(api.getBlob("/media/m1/content")).rejects.toMatchObject({ status: 401 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    // Nhưng /auth/login vẫn được phép gọi bình thường để đăng nhập lại
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          accessToken: "fresh-jwt",
          expiresIn: 900,
          user: { id: "u1", username: "a", roles: ["ADMIN"] },
        },
      }),
    );
    const loginRes = await api.post<{ accessToken: string }>("/auth/login", {
      username: "a",
      password: "b",
    });
    expect(loginRes.accessToken).toBe("fresh-jwt");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("không kích hoạt unauthorizedHandler khi đăng nhập sai mật khẩu (401 tại /auth/login)", async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(
            { success: false, error: { code: "UNAUTHENTICATED", message: "Invalid credentials" } },
            401,
          ),
        ),
      ),
    );

    await expect(
      api.post("/auth/login", { username: "a", password: "wrong" }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Invalid credentials",
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("postForm giữ nguyên FormData và không ép Content-Type application/json", async () => {
    setAuthToken("jwt-media");
    let capturedHeaders: Headers | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        capturedHeaders = new Headers(init?.headers);
        return Promise.resolve(jsonResponse({ success: true, data: { id: "m-1" } }, 201));
      }),
    );

    const form = new FormData();
    form.append("file", new Blob(["abc"], { type: "image/png" }), "cam.png");
    const res = await api.postForm<{ id: string }>("/media?sourceType=USER_UPLOAD", form);

    expect(res.id).toBe("m-1");
    expect(capturedHeaders?.get("Authorization")).toBe("Bearer jwt-media");
    expect(capturedHeaders?.get("Content-Type")).toBeNull();
  });
});
