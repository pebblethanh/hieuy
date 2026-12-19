/* Ôn tập lessons (src/lib/lesson.js, src/lib/lesson-views.js). */
import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { rng, shuffle, nextPhrases, practicePhrases, sameWords, exercisesFor, lessonContext, buildLesson, isRight, deckIds, LESSON_SIZE } from "../src/lib/lesson.js";
import { exerciseHtml, footHtml, endHtml, hubHtml } from "../src/lib/lesson-views.js";
import { PV_CAT } from "../src/lib/phrasal.js";

const PH = data.entries;
const byId = new Map(PH.map((p) => [p.id, p]));
const ctx = lessonContext(PH);
const TODAY = "2026-12-19";
const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim();

describe("picking phrases", () => {
  const ids = PH.slice(0, 20).map((p) => p.id);
  it("puts due phrases before new ones and keeps to the lesson size", () => {
    const review = { [ids[7]]: { b: 2, d: "2026-12-18" }, [ids[9]]: { b: 1, d: "2026-12-30" } };
    const next = nextPhrases(ids, review, TODAY, 10);
    expect(next).toHaveLength(LESSON_SIZE);
    expect(next[0]).toBe(ids[7]);
    expect(next).not.toContain(ids[9]); // not due yet
  });
  it("takes no new phrases once today's budget is spent", () => {
    expect(nextPhrases(ids, {}, TODAY, 0)).toEqual([]);
  });
  it("practises seen phrases, weakest first", () => {
    const review = { [ids[1]]: { b: 4, d: "2027-01-02" }, [ids[2]]: { b: 1, d: "2026-12-25" }, [ids[3]]: { b: 1, d: "2026-12-21" } };
    expect(practicePhrases(ids, review)).toEqual([ids[3], ids[2], ids[1]]);
  });
});

describe("exercises for every phrase", () => {
  const r = rng(7);
  const all = PH.map((p) => ({ p, ex: exercisesFor(p, ctx, r) }));

  it("gives each phrase a recognise and a recall exercise", () => {
    for (const { ex } of all) expect(ex).toHaveLength(2);
  });
  it("always offers the answer, among options that all read differently", () => {
    for (const { p, ex } of all) for (const e of ex) {
      if (!e.options) continue;
      expect(e.options, p.en).toContain(e.answer);
      expect(e.options.length, p.en).toBeGreaterThanOrEqual(2);
      expect(new Set(e.options.map((o) => o.toLowerCase())).size, p.en).toBe(e.options.length);
    }
  });
  it("never offers another phrase's meaning that is also a meaning of this one", () => {
    for (const { p, ex } of all) for (const e of ex) {
      if (e.kind !== "listen") continue;
      const own = new Set([p.vi, ...(p.alts || [])].map(fold));
      for (const o of e.options) if (o !== e.answer) expect(own.has(fold(o)), `${p.en}: ${o}`).toBe(false);
    }
  });
  it("builds a sentence from tiles that hold every word of the answer", () => {
    for (const { p, ex } of all) for (const e of ex) {
      if (e.kind !== "build") continue;
      const bag = e.tiles.map((t) => t.w ?? t);
      for (const w of e.answer) expect(bag, p.en).toContain(w);
      expect(bag.length, p.en).toBeGreaterThan(e.answer.length);
    }
  });
  it("blanks a phrasal verb's particle and offers other particles", () => {
    const pv = all.filter(({ p }) => p.c === PV_CAT).flatMap(({ ex }) => ex).filter((e) => e.kind === "cloze");
    expect(pv.length).toBeGreaterThan(10);
    for (const e of pv) expect(e.options).toContain(e.answer);
  });
  it("uses the natural version when a phrase lists a common mistake", () => {
    const p = PH.find((x) => x.mistakes && x.mistakes.length && !x.items);
    const [, rcl] = exercisesFor(p, ctx, rng(1));
    expect(rcl.kind).toBe("natural");
    expect(rcl.options).toContain(p.mistakes[0][1]);
  });
  it("draws every exercise kind without throwing", () => {
    const kinds = new Set(all.flatMap(({ ex }) => ex.map((e) => e.kind)));
    for (const k of ["choose", "listen", "build", "cloze", "natural"]) expect(kinds).toContain(k);
    for (const { ex } of all.slice(0, 300)) for (const e of ex) {
      const html = exerciseHtml(e, {});
      expect(html.length).toBeGreaterThan(20);
      expect(html).not.toMatch(/undefined|\[object/);
    }
  });
});

describe("a lesson", () => {
  const ps = PH.filter((p) => !p.items).slice(40, 45);
  it("shows new phrases first, asks each, matches pairs, then recalls", () => {
    const L = buildLesson(ps, ctx, { seed: 3, fresh: (id) => id === ps[0].id });
    expect(L[0].kind).toBe("learn");
    expect(L[0].e).toBe(ps[0].id);
    const m = L.findIndex((e) => e.kind === "match");
    expect(m).toBe(1 + ps.length);
    expect(L).toHaveLength(1 + ps.length + 1 + ps.length);
    expect(new Set(L.slice(m + 1).map((e) => e.e))).toEqual(new Set(ps.map((p) => p.id)));
  });
  it("is the same for the same seed", () => {
    expect(JSON.stringify(buildLesson(ps, ctx, { seed: 9 }))).toBe(JSON.stringify(buildLesson(ps, ctx, { seed: 9 })));
  });
  it("skips the match round for fewer than three phrases", () => {
    expect(buildLesson(ps.slice(0, 2), ctx, { seed: 1 }).some((e) => e.kind === "match")).toBe(false);
  });
});

describe("checking answers", () => {
  it("compares tiles loosely and options exactly", () => {
    expect(isRight({ kind: "build", answer: ["I'm", "in!"] }, ["i’m", "in"])).toBe(true);
    expect(isRight({ kind: "build", answer: ["I'm", "in!"] }, ["in", "I'm"])).toBe(false);
    expect(isRight({ kind: "choose", answer: "No way!" }, "No way!")).toBe(true);
    expect(isRight({ kind: "choose", answer: "No way!" }, "Yikes.")).toBe(false);
    expect(sameWords("Get over it!", "get over it")).toBe(true);
  });
});

describe("decks", () => {
  const [a, b, c] = PH;
  const st = { fav: [a.id, "gone"], lists: [{ id: "l1", name: "Đi làm", items: [b.id, c.id] }] };
  it("reads favourites, lists, topics, phrasal verbs and collections", () => {
    expect(deckIds("fav", st, PH, byId)).toEqual([a.id]);
    expect(deckIds("l1", st, PH, byId)).toEqual([b.id, c.id]);
    expect(deckIds("pv", st, PH, byId).length).toBe(PH.filter((p) => p.c === PV_CAT).length);
    expect(deckIds(`t:${a.c}`, st, PH, byId)).toContain(a.id);
    expect(deckIds("c:kethop", st, PH, byId).length).toBeGreaterThan(10);
  });
  it("returns null for a deck that does not exist", () => {
    expect(deckIds("nope", st, PH, byId)).toBeNull();
    expect(deckIds("c:nope", st, PH, byId)).toBeNull();
  });
});

describe("lesson screens", () => {
  it("shows the answer and a next button after checking", () => {
    const ex = { kind: "choose", e: "x", prompt: "Không thể nào!", options: ["No way!", "Yikes."], answer: "No way!", say: "No way!" };
    const ok = footHtml(ex, { phase: "fb", ok: true }, 0);
    expect(ok).toContain("ls-fb ok");
    expect(ok).toContain("data-next");
    const no = footHtml(ex, { phase: "fb", ok: false }, 0);
    expect(no).toContain("ls-fb no");
    expect(no).toContain("No way!");
  });
  it("sums up a finished lesson", () => {
    const html = endHtml({ right: 8, total: 10, secs: 125, phrases: PH.slice(0, 2), missed: new Set([PH[1].id]) });
    expect(html).toContain("80%");
    expect(html).toContain("2:05");
    expect(html).toContain("Ôn lại sớm");
  });
  it("offers a lesson on the hub", () => {
    const html = hubHtml({ st: { total: 10, seen: 0, learned: 0, due: 0, unseen: 10 }, next: 5, dueN: 0, newN: 5, practice: [] });
    expect(html).toContain('data-start="lesson"');
    expect(html).toContain("5 câu mới");
  });
});

it("shuffle keeps every item", () => {
  const xs = [1, 2, 3, 4, 5, 6];
  expect(shuffle(xs, rng(2)).sort()).toEqual(xs);
});
