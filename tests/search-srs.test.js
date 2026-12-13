import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { search } from "../src/lib/search.js";
import { grade, queue, stats, addDays } from "../src/lib/srs.js";
import { slugify, fold } from "../src/lib/text.js";
import { validatePhrases } from "../src/lib/validate.js";
import { rowToEntry } from "../src/lib/load-content.js";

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

describe("search in everyday Vietnamese", () => {
  const top = (q, n = 3) => search(PH, q).slice(0, n).map((p) => p.en);
  it("finds an entry by the other ways people say it", () => {
    expect(top("bận quá")).toContain("I'm swamped today.");
    expect(top("toang")[0]).toBe("We're screwed.");
    expect(top("seen không rep")[0]).toBe("left on read");
    expect(top("đói bụng")).toContain("hangry");
  });
  it("works without accents too", () => {
    expect(top("ban qua")).toContain("I'm swamped today.");
    expect(top("can loi")[0]).toBe("I'm speechless.");
  });
  it("respects accents that were typed: bận is not bạn", () => {
    const r = search(PH, "bận");
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => /bận/i.test([p.vi, ...(p.alts || []), p.use, ...p.ex.flat()].join(" ")))).toBe(true);
  });
  it("understands teen code, but not inside accented words or English", () => {
    expect(top("khum hiểu")).toContain("I'm not sure I follow.");
    expect(top("có ny chưa")[0]).toBe("Are you seeing anyone?");
    expect(top("hóng")[0]).toBe("Spill the tea.");
    expect(top("a bit behind")[0]).toBe("I'm running a bit behind.");
  });
  it("treats old and new tone placement alike (hoà = hòa)", () => {
    const e = [{ id: "x", en: "x", vi: "hòa bình", use: "", ex: [["a", "b"]], sim: [] }];
    expect(search(e, "hoà")).toHaveLength(1);
  });
});

describe("content checks", () => {
  it("accepts alternatives and rejects bad ones", () => {
    const one = (alts) => validatePhrases({ categories: [{ id: "a", name: "A" }], entries: [{ id: "a-1", slug: "x", c: "a", t: "c", r: 1, en: "x", vi: "x", use: "x", ex: [["a", "b"]], sim: [], alts }] });
    expect(one(["sao cũng được"])).toEqual([]);
    expect(one(undefined)).toEqual([]);
    expect(one([""])).toHaveLength(1);
    expect(one("nope")).toHaveLength(1);
  });
  it("reads vi_alts from Supabase rows, leaving it out when empty", () => {
    const r = { id: "a-1", slug: "x", category_id: "a", kind: "c", register: 1, en: "x", vi: "x", use_note: "x", examples: [["a", "b"]], similar_phrases: [] };
    expect(rowToEntry({ ...r, vi_alts: ["toang"] }).alts).toEqual(["toang"]);
    expect(rowToEntry({ ...r, vi_alts: [] }).alts).toBeUndefined();
    expect(rowToEntry(r).alts).toBeUndefined();
  });
  it("the bundled dictionary is valid", () => {
    expect(validatePhrases(data)).toEqual([]);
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
