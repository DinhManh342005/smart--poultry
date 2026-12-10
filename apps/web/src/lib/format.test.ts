import { describe, expect, it } from "vitest";
import { formatDate } from "./format";

describe("formatDate", () => {
  it("trả về gạch ngang khi thiếu giá trị", () => {
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("")).toBe("—");
  });

  it("giữ nguyên chuỗi khi không parse được", () => {
    expect(formatDate("abc")).toBe("abc");
  });

  it("định dạng được ISO date hợp lệ", () => {
    const result = formatDate("2026-12-10T08:30:00Z");
    expect(result).toContain("2026");
  });
});
