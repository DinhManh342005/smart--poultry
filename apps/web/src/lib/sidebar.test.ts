import { beforeEach, describe, expect, it } from "vitest";
import { SIDEBAR_KEY, isSidebarCollapsed, setSidebarCollapsed } from "./sidebar";

describe("sidebar preference", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("mặc định mở rộng thanh điều hướng", () => {
    expect(isSidebarCollapsed()).toBe(false);
  });

  it("thu gọn thì lưu sp-sidebar và đọc lại đúng", () => {
    setSidebarCollapsed(true);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("collapsed");
    expect(isSidebarCollapsed()).toBe(true);
  });

  it("mở rộng lại thì xoá key khỏi storage", () => {
    setSidebarCollapsed(true);
    setSidebarCollapsed(false);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBeNull();
    expect(isSidebarCollapsed()).toBe(false);
  });
});
