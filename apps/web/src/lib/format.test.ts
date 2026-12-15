import { describe, expect, it } from "vitest";
import { formatDate, formatDateOnly, formatNumber } from "./format";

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

describe("formatDateOnly", () => {
  it("định dạng LocalDate YYYY-MM-DD không kèm giờ", () => {
    const result = formatDateOnly("2026-12-10");
    expect(result).toContain("2026");
    expect(result).not.toContain(":");
  });

  it("trả về gạch ngang khi rỗng", () => {
    expect(formatDateOnly(undefined)).toBe("—");
  });
});

describe("formatNumber", () => {
  it("định dạng số kiểu vi-VN cho cả string và number", () => {
    expect(formatNumber(24.2, "°C")).toBe("24,2 °C");
    expect(formatNumber("1988", "con", 0)).toBe("1.988 con");
    expect(formatNumber(undefined)).toBe("—");
  });
});
