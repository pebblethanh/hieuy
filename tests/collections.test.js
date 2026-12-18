import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { COLLECTIONS, parseCol, colsOf, inCol, groupByCol, isColHome, hasSlots, slotHtml, slotPlain, sayText, colById, findCols } from "../src/lib/collections.js";
import { search } from "../src/lib/search.js";
import { validatePhrases } from "../src/lib/validate.js";

const fx = JSON.parse(readFileSync(new URL("./fixtures/phrases.json", import.meta.url), "utf8"));
const PH = fx.entries;

describe("collections", () => {
  it("has unique ids, slugs and group ids", () => {
    const uniq = (a) => new Set(a).size === a.length;
    expect(uniq(COLLECTIONS.map((c) => c.id))).toBe(true);
    expect(uniq(COLLECTIONS.map((c) => c.slug))).toBe(true);
    for (const c of COLLECTIONS) expect(uniq(c.groups.map(([g]) => g)), c.id).toBe(true);
  });
  it("reads collection/group tags and ignores unknown ones", () => {
    expect(parseCol("thanhngu/de")).toEqual(["thanhngu", "de"]);
    expect(parseCol("thanhngu/nope")).toBe(null);
    expect(parseCol("nope/de")).toBe(null);
    expect(parseCol("thanhngu/de/x")).toBe(null);
    const p = { cols: ["tunoi/mo", "bogus/x", "thanhngu/de"] };
    expect(colsOf(p).map((x) => `${x.col.id}/${x.g}`)).toEqual(["thanhngu/de", "tunoi/mo"]);
    expect(colsOf({})).toEqual([]);
  });
  it("groups a collection's entries in group order, each under its first group there", () => {
    const c = colById("thanhngu");
    const list = [{ en: "a", cols: ["thanhngu/thoi"] }, { en: "b", cols: ["thanhngu/de", "thanhngu/thoi"] }, { en: "c", cols: ["kethop/make"] }];
    const g = groupByCol(c, inCol("thanhngu", list));
    expect(g.map((x) => [x.id, x.items.map((p) => p.en)])).toEqual([["de", ["b"]], ["thoi", ["a"]]]);
  });
  it("marks pattern slots, escaped, and knows what a play button reads", () => {
    expect(hasSlots("There's no point in [V-ing]")).toBe(true);
    expect(hasSlots("Fair enough.")).toBe(false);
    expect(slotHtml("a <b> [V-ing]")).toBe('a &lt;b&gt; <i class="slot">V-ing</i>');
    expect(slotPlain("The more [S + V], the more [S + V]")).toBe("The more S + V, the more S + V");
    expect(sayText({ en: "say vs tell", items: [{ w: "say" }, { w: "tell" }] })).toBe("say, tell");
    expect(sayText({ en: "I can't help [V-ing]" })).toBe(null);
    expect(sayText({ en: "Fair enough." })).toBe("Fair enough.");
  });
  it("finds the collection a search names, with or without accents", () => {
    const ids = (q) => findCols(q).map((c) => c.id);
    expect(ids("thành ngữ")).toEqual(["thanhngu"]);
    expect(ids("thanh ngu")).toEqual(["thanhngu"]);
    expect(ids("cac thanh ngu hay")).toEqual(["thanhngu"]);
    expect(ids("slang")).toEqual(["tienglong"]);
    expect(ids("tu de nham")).toEqual(["denham"]);
    expect(ids("Synonyms")).toEqual(["dongnghia"]);
    // short or ordinary queries name no collection
    for (const q of ["ho", "the", "happy", "ban qua", "khong gap"]) expect(ids(q)).toEqual([]);
    for (const c of COLLECTIONS) expect(ids(c.name)).toContain(c.id);
  });
});

describe("collection content in the fixture", () => {
  const homes = PH.filter((p) => isColHome(p.c));
  it("puts every collection item in its own collection, with the right shape", () => {
    expect(homes.length).toBeGreaterThan(200);
    for (const p of homes) {
      const c = colById(p.c);
      expect(colsOf(p).some((x) => x.col === c), p.id).toBe(true);
      if (c.shape === "phrase") expect(p.items, p.id).toBeUndefined();
      else expect(p.items.length, p.id).toBeGreaterThanOrEqual(2);
      if (c.shape === "ladder") p.items.forEach((x, i) => i && expect(x.lvl, p.id).toBeGreaterThanOrEqual(p.items[i - 1].lvl));
      expect(p.ipa || p.items || hasSlots(p.en), p.id).toBeTruthy();
    }
  });
  it("has every collection filled, and only valid tags anywhere", () => {
    for (const c of COLLECTIONS) expect(inCol(c.id, PH).length, c.id).toBeGreaterThanOrEqual(15);
    for (const p of PH) for (const t of p.cols || []) expect(parseCol(t), `${p.id} ${t}`).toBeTruthy();
    expect(validatePhrases(fx)).toEqual([]);
  });
  it("finds a set by one of its words", () => {
    const hit = (q) => search(PH, q).slice(0, 3).map((p) => p.en);
    expect(hit("delighted")).toContain("happy → glad → delighted → thrilled");
    expect(hit("lend")).toContain("borrow vs lend");
    expect(hit("decisively")).toContain("decide → decision → decisive → decisively");
  });
});
