import { describe, expect, it } from "vitest";
import { environmentReportPath } from "./reports";

describe("reports api", () => {
  it("dựng đường dẫn môi trường với khoảng thời gian chính xác", () => {
    const now = new Date("2026-12-12T10:00:00.000Z").getTime();
    const path = environmentReportPath("house-1", 24, now);
    const url = new URL(path, "http://localhost");

    expect(url.pathname).toBe("/reports/houses/house-1/environment");
    expect(url.searchParams.get("to")).toBe("2026-12-12T10:00:00.000Z");
    expect(url.searchParams.get("from")).toBe("2026-12-11T10:00:00.000Z");
  });
});
