import { describe, expect, it } from "vitest";
import type { ChartPoint } from "../api/dashboard";
import {
  buildSmoothPath,
  parseClock,
  pickLabelIndices,
  seriesSpanHours,
  takeWindow,
} from "./chart";

function point(time: string, temp = 27): ChartPoint {
  return { time, temp, humidity: 60 };
}

describe("parseClock", () => {
  it("đọc giờ:phút và từ chối chuỗi lạ", () => {
    expect(parseClock("02:30")).toBe(150);
    expect(parseClock("23:59")).toBe(1439);
    expect(parseClock("2:05")).toBe(125);
    expect(parseClock("2:5")).toBeNull();
    expect(parseClock("24:00")).toBeNull();
    expect(parseClock("abc")).toBeNull();
  });
});

describe("seriesSpanHours", () => {
  it("nhận bước 2 giờ và khoảng 22 giờ", () => {
    const series = [
      "00:00",
      "02:00",
      "04:00",
      "06:00",
      "08:00",
      "10:00",
      "12:00",
      "14:00",
      "16:00",
      "18:00",
      "20:00",
      "22:00",
    ].map((time) => point(time));
    const { stepHours, spanHours } = seriesSpanHours(series);
    expect(stepHours).toBe(2);
    expect(spanHours).toBe(22);
  });

  it("vẫn đúng khi vắt qua nửa đêm", () => {
    const series = ["22:00", "00:00", "02:00"].map((time) => point(time));
    expect(seriesSpanHours(series).stepHours).toBe(2);
  });
});

describe("takeWindow", () => {
  const series = Array.from({ length: 12 }, (_, index) =>
    point(`${String(index * 2).padStart(2, "0")}:00`),
  );

  it("giữ nguyên khi cửa sổ lớn hơn dữ liệu", () => {
    expect(takeWindow(series, 24).points).toHaveLength(12);
  });

  it("cắt còn khoảng 6 giờ (4 điểm)", () => {
    const result = takeWindow(series, 6);
    expect(result.points).toHaveLength(4);
    expect(result.points.at(-1)?.time).toBe("22:00");
  });

  it("không trả về ít hơn 3 điểm", () => {
    expect(takeWindow(series, 1).points.length).toBe(3);
  });
});

describe("buildSmoothPath", () => {
  it("đi qua điểm đầu, dùng lệnh C và không có NaN", () => {
    const path = buildSmoothPath([
      { x: 0, y: 10 },
      { x: 20, y: 4 },
      { x: 40, y: 18 },
    ]);
    expect(path.startsWith("M 0 10")).toBe(true);
    expect(path.match(/C/g)).toHaveLength(2);
    expect(path).not.toContain("NaN");
  });

  it("không vọt lố (overshoot) ở đoạn phẳng sau đoạn dốc", () => {
    const path = buildSmoothPath([
      { x: 0, y: 30 },
      { x: 20, y: 10 },
      { x: 40, y: 10 },
      { x: 60, y: 10 },
    ]);
    const controlYs = [...path.matchAll(/C [\d.-]+ ([\d.-]+), [\d.-]+ ([\d.-]+),/g)].flatMap(
      (match) => [Number(match[1]), Number(match[2])],
    );
    expect(controlYs.length).toBeGreaterThan(0);
    expect(Math.min(...controlYs)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...controlYs)).toBeLessThanOrEqual(30);
  });
});

describe("pickLabelIndices", () => {
  it("bỏ nhãn sát nhãn cuối để không chồng chữ", () => {
    const xOf = (index: number) => index * 46;
    const indices = pickLabelIndices(12, xOf, { minGap: 52, endPadding: 44, endX: xOf(11) });
    expect(indices.every((index) => xOf(index) <= xOf(11) - 44)).toBe(true);
    expect(indices).not.toContain(11);
  });
});
