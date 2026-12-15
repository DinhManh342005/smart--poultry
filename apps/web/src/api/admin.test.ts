import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAuditLogsPath,
  createAdminUser,
  fetchAdminUsers,
  fetchAuditLogs,
  fetchMyProfile,
  updateAdminUser,
  updateAdminUserStatus,
  updateMyProfile,
} from "./admin";
import { setAuthToken } from "./client";

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

afterEach(() => {
  setAuthToken(null);
  vi.unstubAllGlobals();
});

describe("profile, admin users & audit logs api", () => {
  it("dựng query nhật ký kiểm toán đúng tham số", () => {
    expect(buildAuditLogsPath({ resourceType: "DEVICE_COMMAND", action: "CREATE" })).toBe(
      "/admin/audit-logs?resourceType=DEVICE_COMMAND&action=CREATE&page=0&size=30",
    );
  });

  it("gọi đúng các endpoint /users/me, /admin/users và /admin/audit-logs", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url =
          typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        calls.push(`${init?.method ?? "GET"} ${url}`);
        return Promise.resolve(jsonResponse({ success: true, data: { content: [] } }));
      }),
    );

    await fetchMyProfile();
    await updateMyProfile({ fullName: "Đạt Lê" });
    await fetchAdminUsers(0, 20);
    await createAdminUser({
      username: "staff02",
      email: "staff02@smartpoultry.vn",
      password: "Password123!",
      roles: ["STAFF"],
    });
    await updateAdminUser("u1", { roles: ["FARM_MANAGER"] });
    await updateAdminUserStatus("u1", { isLocked: false, isActive: true });
    await fetchAuditLogs({ page: 0, size: 20 });

    expect(calls).toEqual([
      "GET /api/v1/users/me",
      "PATCH /api/v1/users/me",
      "GET /api/v1/admin/users?page=0&size=20",
      "POST /api/v1/admin/users",
      "PATCH /api/v1/admin/users/u1",
      "PATCH /api/v1/admin/users/u1/status",
      "GET /api/v1/admin/audit-logs?page=0&size=20",
    ]);
  });
});
