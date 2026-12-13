import { describe, it, expect } from "vitest";
import { SCENES, sceneById } from "../src/lib/scenes/meta.js";
import { ART, sceneSvg } from "../src/lib/scenes/art.js";

describe("welcome-page scenes", () => {
  it("draws every listed scene", () => {
    expect(Object.keys(ART).sort()).toEqual(SCENES.map((s) => s.id).sort());
  });
  for (const { id } of SCENES) {
    it(`${id}: a clean SVG with a day and a night look and the mascot`, () => {
      const s = sceneSvg(id);
      expect(s.startsWith("<svg ")).toBe(true);
      expect(s.endsWith("</svg>")).toBe(true);
      expect(s).not.toMatch(/NaN|undefined|\b(width|height|r|rx|ry)="-/);
      expect(s).toMatch(/class="nt"/);
      expect(s).toMatch(/:root\[data-theme="dark"\]/);
      expect((s.match(/<svg /g) || []).length).toBe(2); // the scene and the mascot inside it
      expect((s.match(/<g[\s>]/g) || []).length).toBe((s.match(/<\/g>/g) || []).length);
      for (const [, ref] of s.matchAll(/url\(#([\w-]+)\)/g)) expect(s, `#${ref}`).toContain(`id="${ref}"`);
    });
  }
  it("knows the boot script's list of names", async () => {
    const boot = (await import("node:fs")).readFileSync("public/boot.js", "utf8");
    for (const { id } of SCENES) expect(boot).toContain(id);
    expect(sceneById("nowhere")).toBeUndefined();
  });
});
