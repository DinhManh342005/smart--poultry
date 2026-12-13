import { describe, expect, it } from "vitest";
import { buildCsvContent, environmentReportPath } from "./reports";

describe("reports api", () => {
  it("dựng đường dẫn môi trường với khoảng thời gian chính xác", () => {
    const now = new Date("2026-12-12T10:00:00.000Z").getTime();
    const path = environmentReportPath("house-1", 24, now);
    const url = new URL(path, "http://localhost");

    expect(url.pathname).toBe("/reports/houses/house-1/environment");
    expect(url.searchParams.get("to")).toBe("2026-12-12T10:00:00.000Z");
    expect(url.searchParams.get("from")).toBe("2026-12-11T10:00:00.000Z");
  });

  it("xuất CSV kèm UTF-8 BOM và escape dấu phẩy / ngoặc kép", () => {
    const csv = buildCsvContent(
      ["Chỉ số", "Giá trị", "Ghi chú"],
      [
        ["Nhiệt độ", 26.4, "Chuồng A, ổn định"],
        ["NH3", 14, 'Cảm biến "IOT-A-AQ"'],
      ],
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Chuồng A, ổn định"');
    expect(csv).toContain('"Cảm biến ""IOT-A-AQ"""');
  });
});
