import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { TOON_LINES } from "../src/lib/toon.js";
import { pixelHoi, pixelY } from "../src/lib/pixel.js";

// The frames global.css switches between; a sprite missing one would freeze or vanish.
const frames = (s) => [...s.matchAll(/class="px-[a-z]+ (px-[a-z]+-[a-z]+)"/g)].map((m) => m[1]);

describe("welcome cartoon", () => {
  it("draws Hỏi with every frame the CSS uses", () => {
    const f = frames(pixelHoi());
    for (const c of ["px-eye-open", "px-eye-blink", "px-eye-joy", "px-mouth-open", "px-leg-stand"]) expect(f).toContain(c);
  });
  it("draws Ý with every frame the CSS uses", () => {
    const f = frames(pixelY());
    for (const c of ["px-eye-open", "px-eye-blink", "px-eye-joy", "px-mouth-shut", "px-mouth-open", "px-leg-stand"]) expect(f).toContain(c);
  });
  it("keeps the sprites on the pixel grid", () => {
    for (const s of [pixelHoi(), pixelY()]) {
      expect(s).toContain('shape-rendering="crispEdges"');
      for (const [, x, y, w] of s.matchAll(/<rect class="c-\w" x="(\d+)" y="(\d+)" width="(\d+)"/g)) {
        expect([x % 8, y % 8, w % 8]).toEqual([0, 0, 0]);
      }
    }
  });
  it("only uses lines that are in the dictionary", () => {
    const d = JSON.parse(readFileSync(new URL("./fixtures/phrases.json", import.meta.url), "utf8"));
    const en = new Set((d.entries || d).map((e) => e.en));
    expect(TOON_LINES.filter((l) => !en.has(l))).toEqual([]);
  });
});
