import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { search } from "../src/lib/search.js";
import { grade, queue, stats, addDays } from "../src/lib/srs.js";
import { slugify, fold } from "../src/lib/text.js";
import { validatePhrases } from "../src/lib/validate.js";

const PH = data.entries;
const first = (q) => search(PH, q)[0] && search(PH, q)[0].en;

describe("search", () => {
  it("finds Vietnamese without accents", () => {
    expect(first("khong gap")).toBe("No rush.");
  });
  it("puts an exact headword first", () => {
    expect(first("got it")).toBe("Got it.");
    expect(first("deal")).toBe("Deal.");
  });
  it("ranks headword/meaning matches above matches buried in examples", () => {
    const r = search(PH, "cam on").map((p) => p.en);
    const hit = PH.find((p) => fold(p.vi).startsWith("cam on"));
    if (hit) expect(r.indexOf(hit.en)).toBeLessThan(5);
    expect(r.length).toBeGreaterThan(0);
  });
  it("ignores punctuation and apostrophes", () => {
    expect(first("hows it going")).toBe("How's it going?");
    expect(first("How's it going?")).toBe("How's it going?");
  });
  it("needs every word to match", () => {
    expect(search(PH, "xyzzy cam on")).toEqual([]);
    expect(search(PH, "   ")).toEqual([]);
  });
});

describe("spaced repetition", () => {
  const T = "2026-12-13";
  it("moves up a box and out in time when remembered", () => {
    expect(grade(null, true, T)).toEqual({ b: 1, d: "2026-12-14" });
    expect(grade({ b: 3, d: T }, true, T)).toEqual({ b: 4, d: addDays(T, 16) });
    expect(grade({ b: 5, d: T }, true, T).b).toBe(5);
  });
  it("goes back to the start when forgotten", () => {
    expect(grade({ b: 4, d: T }, false, T)).toEqual({ b: 0, d: T });
  });
  it("queues due cards first, then a limited number of new ones", () => {
    const review = { a: { b: 1, d: "2026-12-10" }, b: { b: 2, d: "2026-12-20" }, c: { b: 0, d: "2026-12-13" } };
    expect(queue(["a", "b", "c", "n1", "n2", "n3"], review, T, 2)).toEqual(["a", "c", "n1", "n2"]);
  });
  it("counts progress", () => {
    const review = { a: { b: 4, d: "2027-01-01" }, b: { b: 1, d: "2026-12-01" } };
    expect(stats(["a", "b", "c"], review, T)).toEqual({ total: 3, seen: 2, learned: 1, due: 1, unseen: 1 });
  });
  it("addDays crosses months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("content", () => {
  it("the test snapshot of the dictionary is valid", () => {
    expect(validatePhrases(data)).toEqual([]);
  });
  it("catches common mistakes", () => {
    const bad = { categories: [{ id: "a", name: "A" }], entries: [
      { id: "a-1", slug: "x", c: "zz", t: "c", r: 4, en: "x", vi: "x", use: "x", ex: [["only one"]], sim: [] },
      { id: "a-1", slug: "x", c: "a", t: "c", r: 1, en: "y", vi: "y", use: "y", ex: [["a", "b"]], sim: [] },
    ] };
    const errs = validatePhrases(bad).join("\n");
    expect(errs).toMatch(/unknown category/);
    expect(errs).toMatch(/register/);
    expect(errs).toMatch(/example 1/);
    expect(errs).toMatch(/duplicate id/);
    expect(errs).toMatch(/duplicate slug/);
  });
  it("slugify", () => {
    expect(slugify("How's it going?")).toBe("hows-it-going");
    expect(slugify("Đồng ý")).toBe("dong-y");
  });
});
