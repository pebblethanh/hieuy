/* Sổ tay rules (src/lib/book-views.js). */
import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { savedIds, overview, stateOf, sortItems, linkedEntry, dictMatches, copyText, summaryHtml, rowHtml, popHtml, mineHtml } from "../src/lib/book-views.js";

const PH = data.entries;
const byId = new Map(PH.map((p) => [p.id, p]));
const bySlug = new Map(PH.map((p) => [p.slug, p]));
const TODAY = "2026-12-19";
const [a, b, c, d] = PH.slice(0, 4);

describe("Sổ tay summary", () => {
  const s = {
    fav: [a.id, b.id], lists: [{ id: "l", name: "Đi làm", items: [b.id, c.id] }],
    mine: [{ id: "m", vi: "x" }],
    review: { [a.id]: { b: 1, d: "2026-12-18" }, [c.id]: { b: 4, d: "2027-01-10" }, gone: { b: 5, d: "2026-01-01" } },
  };
  it("counts every saved phrase once, across favourites and lists", () => {
    expect([...savedIds(s)].sort()).toEqual([a.id, b.id, c.id].sort());
  });
  it("counts due and known phrases, skipping entries that no longer exist", () => {
    expect(overview(s, TODAY, (id) => byId.has(id))).toEqual({ saved: 3, due: 1, known: 1, mine: 1 });
  });
  it("links the due tile to Ôn tập only when something is due", () => {
    expect(summaryHtml({ saved: 3, due: 2, known: 0, mine: 0 })).toContain('href="/on-tap?bo=all"');
    expect(summaryHtml({ saved: 3, due: 0, known: 0, mine: 0 })).not.toContain("/on-tap");
  });
});

describe("learning state and sorting", () => {
  it("reads new, due, learning and known from review progress", () => {
    expect(stateOf(undefined, TODAY)).toBe("new");
    expect(stateOf({ b: 5, d: "2026-12-19" }, TODAY)).toBe("due");
    expect(stateOf({ b: 2, d: "2026-12-25" }, TODAY)).toBe("learn");
    expect(stateOf({ b: 4, d: "2026-12-25" }, TODAY)).toBe("known");
  });
  it("sorts newest saved first, A–Z, or what needs review first", () => {
    const items = [a, b, c, d];
    const rev = { [c.id]: { b: 1, d: "2026-12-01" }, [b.id]: { b: 4, d: "2027-02-01" }, [d.id]: { b: 2, d: "2027-01-01" } };
    expect(sortItems(items, "new", rev, TODAY).map((p) => p.id)).toEqual([d, c, b, a].map((p) => p.id));
    const az = sortItems(items, "az", rev, TODAY).map((p) => p.en.toLowerCase());
    expect(az).toEqual([...az].sort((x, y) => x.localeCompare(y, "en")));
    expect(sortItems(items, "due", rev, TODAY).map((p) => p.id)).toEqual([c, a, d, b].map((p) => p.id));
  });
});

describe("Câu của tôi and the dictionary", () => {
  it("recognises a link to one of our own entries, on any host", () => {
    expect(linkedEntry(`https://hieuroi.vercel.app/e/${a.slug}`, bySlug)).toBe(a);
    expect(linkedEntry(`http://localhost:4321/e/${a.slug}`, bySlug)).toBe(a);
    expect(linkedEntry("https://youtube.com/watch?v=1", bySlug)).toBe(null);
    expect(linkedEntry("", bySlug)).toBe(null);
  });
  it("suggests the dictionary phrase for a Vietnamese sentence", () => {
    expect(dictMatches(PH, "không gấp đâu").map((p) => p.en)).toContain("No rush.");
    expect(dictMatches(PH, "cạn lời")[0].en).toMatch(/speechless/i);
    expect(dictMatches(PH, "x")).toEqual([]);
  });
  it("shows a linked sentence as the entry, with its sound; an unlinked one with suggestions", () => {
    const linked = mineHtml({ id: "m", vi: "không gấp đâu", en: "No rush.", link: "https://h/e/no-rush" }, { linked: bySlug.get("no-rush") });
    expect(linked).toContain('href="/e/no-rush"');
    expect(linked).toContain("data-say");
    const open = mineHtml({ id: "m", vi: "không gấp đâu", en: "" }, { sugg: [bySlug.get("no-rush")] });
    expect(open).toContain('data-use="m"');
    expect(open).toContain("Chưa có câu tiếng Anh");
  });
});

describe("rows", () => {
  it("can be heard, added to a list and removed, each with a clear label", () => {
    const h = rowHtml(a, "due", { where: "Yêu thích" });
    expect(h).toContain(`data-rm="${a.id}"`);
    expect(h).toContain(`data-pop="${a.id}"`);
    expect(h).toContain("khỏi Yêu thích");
    expect(h).toContain("Cần ôn");
  });
  it("ticks the lists a phrase is already in", () => {
    const h = popHtml(a, [{ id: "x", name: "X", items: [a.id] }, { id: "y", name: "Y", items: [] }]);
    expect(h).toMatch(/data-tog="x"[^>]*checked/);
    expect(h).not.toMatch(/data-tog="y"[^>]*checked/);
  });
  it("copies as one line a phrase", () => {
    expect(copyText([["No rush.", "Không gấp đâu."], ["Hi", ""]])).toBe("No rush. — Không gấp đâu.\nHi");
  });
});
