import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FarmScene } from "./FarmScene";

describe("FarmScene", () => {
  const html = renderToString(<FarmScene />);

  it("mọi url(#id) trong SVG đều trỏ tới def đã khai báo", () => {
    const refs = [...html.matchAll(/url\(#([\w-]+)\)/g)].map((match) => match[1]);
    const ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map((match) => match[1]));

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ids.has(ref), `thiếu định nghĩa cho #${ref}`).toBe(true);
    }
  });

  it("vẽ đủ ba chú gà con dưới đèn", () => {
    const chicks = html.match(/class="scene-chick"/g) ?? [];
    expect(chicks).toHaveLength(3);
  });
});
