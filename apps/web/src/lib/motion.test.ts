import { beforeEach, describe, expect, it } from "vitest";
import { MOTION_KEY, initMotionPreference, isMotionReduced, setMotionReduced } from "./motion";

describe("motion preference", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.motion;
  });

  it("mặc định bật chuyển động", () => {
    expect(isMotionReduced()).toBe(false);
    initMotionPreference();
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });

  it("bật giảm chuyển động thì lưu storage và gắn data-motion", () => {
    setMotionReduced(true);
    expect(window.localStorage.getItem(MOTION_KEY)).toBe("reduce");
    expect(document.documentElement.dataset.motion).toBe("reduce");
    expect(isMotionReduced()).toBe(true);
  });

  it("tắt lại thì xoá storage và data-motion", () => {
    setMotionReduced(true);
    setMotionReduced(false);
    expect(window.localStorage.getItem(MOTION_KEY)).toBeNull();
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });
});
