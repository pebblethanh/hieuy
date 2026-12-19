import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { TOON_LINES, toonHoi, toonY } from "../src/lib/toon.js";

describe("welcome cartoon", () => {
  it("gives Hỏi's eyes, mouth and arm their animation classes", () => {
    const s = toonHoi();
    for (const c of ["tn-eyes", "tn-mouth", "tn-smile", "tn-open", "tn-arm"]) expect(s).toContain(`class="${c}"`);
  });
  it("draws Ý with the same moving parts", () => {
    const s = toonY();
    for (const c of ["tn-eyes", "tn-smile", "tn-open", "tn-arm"]) expect(s).toContain(`class="${c}"`);
  });
  it("only uses lines that are in the dictionary", () => {
    const d = JSON.parse(readFileSync(new URL("./fixtures/phrases.json", import.meta.url), "utf8"));
    const en = new Set((d.entries || d).map((e) => e.en));
    expect(TOON_LINES.filter((l) => !en.has(l))).toEqual([]);
  });
});
