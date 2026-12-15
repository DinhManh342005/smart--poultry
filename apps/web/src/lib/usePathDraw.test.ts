import { describe, expect, it } from "vitest";
import { areaOpacityAt, easeOutCubic } from "./usePathDraw";

describe("usePathDraw helpers", () => {
  it("easeOutCubic biên đúng 0..1 và tăng đơn điệu", () => {
    expect(easeOutCubic(-0.5)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(1.5)).toBe(1);
  });

  it("areaOpacityAt ẩn ở đầu nhịp vẽ và hiện đủ ở cuối", () => {
    expect(areaOpacityAt(0)).toBe(0);
    expect(areaOpacityAt(0.35)).toBe(0);
    expect(areaOpacityAt(0.7)).toBeGreaterThan(0);
    expect(areaOpacityAt(1)).toBe(1);
  });
});
