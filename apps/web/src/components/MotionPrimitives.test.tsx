import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { CountUpValue, Reveal } from "./MotionPrimitives";

afterEach(() => {
  delete document.documentElement.dataset.motion;
});

describe("MotionPrimitives", () => {
  it("CountUpValue hiển thị ngay giá trị đích theo vi-VN khi giảm chuyển động", () => {
    document.documentElement.dataset.motion = "reduce";
    expect(renderToString(<CountUpValue value={5415} unit="con" />)).toContain("5.415 con");
    expect(renderToString(<CountUpValue value={98.5} decimals={1} unit="%" />)).toContain("98,5 %");
    expect(renderToString(<CountUpValue value={null} />)).toContain("—");
  });

  it("Reveal gắn lớp reveal-block", () => {
    const html = renderToString(<Reveal>Nội dung</Reveal>);
    expect(html).toContain("reveal-block");
    expect(html).toContain("Nội dung");
  });
});
