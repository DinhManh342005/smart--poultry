import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { setMotionReduced } from "../lib/motion";
import {
  AnimatedProgressBar,
  CountUpValue,
  Reveal,
  SmoothNumber,
  TimelineAccentBar,
} from "./MotionPrimitives";

afterEach(() => {
  setMotionReduced(false);
});

describe("MotionPrimitives", () => {
  it("CountUpValue hiển thị ngay giá trị đích theo vi-VN khi giảm chuyển động", () => {
    setMotionReduced(true);
    expect(renderToString(<CountUpValue value={5415} unit="con" />)).toContain("5.415 con");
    expect(renderToString(<CountUpValue value={98.5} decimals={1} unit="%" />)).toContain("98,5 %");
    expect(renderToString(<CountUpValue value={null} />)).toContain("—");
  });

  it("SmoothNumber định dạng đúng số thập phân và hậu tố khi giảm chuyển động", () => {
    setMotionReduced(true);
    expect(renderToString(<SmoothNumber value={99.4} decimals={1} suffix="%" />)).toContain(
      "99,4%",
    );
    expect(renderToString(<SmoothNumber value={null} />)).toContain("—");
  });

  it("AnimatedProgressBar đặt sẵn clip-path đích và không bật sheen khi giảm chuyển động", () => {
    setMotionReduced(true);
    const html = renderToString(
      <AnimatedProgressBar percent={75} barClassName="bg-primary" sheen active />,
    );
    expect(html).toContain("inset(0 25.00% 0 0 round 999px)");
    expect(html).not.toContain("progress-bar-sheen");
  });

  it("TimelineAccentBar đặt scaleX(1) cho mốc đã qua khi giảm chuyển động", () => {
    setMotionReduced(true);
    const filledHtml = renderToString(<TimelineAccentBar filled barClassName="bg-normal" />);
    const emptyHtml = renderToString(<TimelineAccentBar filled={false} barClassName="bg-normal" />);
    expect(filledHtml).toContain("scaleX(1)");
    expect(emptyHtml).toContain("scaleX(0)");
  });

  it("Reveal gắn lớp reveal-block", () => {
    const html = renderToString(<Reveal>Nội dung</Reveal>);
    expect(html).toContain("reveal-block");
    expect(html).toContain("Nội dung");
  });
});
