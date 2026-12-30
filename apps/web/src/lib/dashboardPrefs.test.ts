import { beforeEach, describe, expect, it } from "vitest";
import {
  clearDashboardVisibility,
  countVisibleWidgets,
  createDefaultDashboardVisibility,
  DASHBOARD_WIDGETS,
  isDefaultDashboardVisibility,
  loadDashboardVisibility,
  saveDashboardVisibility,
} from "./dashboardPrefs";

describe("dashboardPrefs", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("trả về mặc định hiển thị toàn bộ khối khi chưa tuỳ chỉnh", () => {
    const vis = loadDashboardVisibility("admin");
    expect(isDefaultDashboardVisibility(vis)).toBe(true);
    expect(countVisibleWidgets(vis)).toBe(DASHBOARD_WIDGETS.length);
  });

  it("lưu bền cấu hình ẩn/hiện riêng theo từng tài khoản và đặt lại sạch sẽ", () => {
    const staffPrefs = {
      ...createDefaultDashboardVisibility(),
      envChart: false,
      aiRecommendations: false,
    };
    saveDashboardVisibility("staff01", staffPrefs);

    const loadedStaff = loadDashboardVisibility("staff01");
    expect(loadedStaff.envChart).toBe(false);
    expect(loadedStaff.aiRecommendations).toBe(false);
    expect(loadedStaff.careChecklist).toBe(true);
    expect(countVisibleWidgets(loadedStaff)).toBe(DASHBOARD_WIDGETS.length - 2);
    expect(isDefaultDashboardVisibility(loadedStaff)).toBe(false);

    // Tài khoản khác không bị ảnh hưởng
    expect(isDefaultDashboardVisibility(loadDashboardVisibility("admin"))).toBe(true);

    clearDashboardVisibility("staff01");
    expect(isDefaultDashboardVisibility(loadDashboardVisibility("staff01"))).toBe(true);
  });

  it("chịu lỗi an toàn khi dữ liệu localStorage bị hỏng", () => {
    window.localStorage.setItem("sp-dashboard-widgets-v1:demo", "{bad-json");
    expect(isDefaultDashboardVisibility(loadDashboardVisibility("demo"))).toBe(true);
  });
});
