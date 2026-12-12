import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SlidingTabs } from "./SlidingTabs";

describe("SlidingTabs", () => {
  it("render đúng role tablist, đánh dấu data-active và aria-selected cho tab đang chọn", () => {
    const html = renderToString(
      <SlidingTabs
        ariaLabel="Loại báo cáo"
        value="flock"
        onChange={() => {}}
        items={[
          { value: "env", label: "Môi trường" },
          { value: "flock", label: "Đàn gà" },
        ]}
      />,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('data-active="true"');
    expect(html).toContain("text-primary-text");
  });

  it("hỗ trợ role group với aria-pressed cho nhóm nút lọc", () => {
    const html = renderToString(
      <SlidingTabs
        role="group"
        ariaLabel="Khoảng thời gian"
        value="24"
        onChange={() => {}}
        items={[
          { value: "24", label: "24 giờ" },
          { value: "168", label: "7 ngày" },
        ]}
      />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="true"');
  });
});
