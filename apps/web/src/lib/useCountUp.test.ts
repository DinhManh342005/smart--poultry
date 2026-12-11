import { describe, expect, it } from "vitest";
import { formatMetricNumber, metricDecimals, parseMetricNumber } from "./useCountUp";

describe("parseMetricNumber", () => {
  it("đọc số thập phân kiểu Việt Nam và số nguyên", () => {
    expect(parseMetricNumber("26,1")).toBe(26.1);
    expect(parseMetricNumber("21")).toBe(21);
    expect(parseMetricNumber("8")).toBe(8);
    expect(parseMetricNumber("5.438")).toBe(5438);
  });

  it("trả null cho giá trị không phải số", () => {
    expect(parseMetricNumber("—")).toBeNull();
    expect(parseMetricNumber("")).toBeNull();
  });
});

describe("metricDecimals", () => {
  it("lấy số lẻ từ chuỗi nguồn, kể cả 0", () => {
    expect(metricDecimals("26,1")).toBe(1);
    expect(metricDecimals("26,0")).toBe(1);
    expect(metricDecimals("67")).toBe(0);
  });
});

describe("formatMetricNumber", () => {
  it("giữ đúng số lẻ truyền vào", () => {
    expect(formatMetricNumber(25.9, 1)).toBe("25,9");
    expect(formatMetricNumber(26, 1)).toBe("26,0");
    expect(formatMetricNumber(66.4, 0)).toBe("66");
  });

  it("dùng dấu chấm hàng nghìn kiểu Việt Nam", () => {
    expect(formatMetricNumber(5438, 0)).toBe("5.438");
  });
});
