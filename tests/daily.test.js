/* Câu hôm nay and Gợi ý hôm nay (src/lib/daily.js). */
import { describe, it, expect } from "vitest";
import data from "./fixtures/phrases.json";
import { dailyOrder, phraseOn, picksFor, goodDaily, isTopic, dayNo } from "../src/lib/daily.js";
import { todayCard, picksHtml, dayLabel } from "../src/lib/daily-views.js";
import { PV_CAT } from "../src/lib/phrasal.js";

const PH = data.entries;
const day = (y, m, d) => new Date(y, m - 1, d);

describe("Câu hôm nay", () => {
  it("is a full sentence from an everyday topic, with pronunciation and examples", () => {
    for (let k = 0; k < 60; k++) {
      const p = phraseOn(PH, day(2026, 12, 19), k);
      expect(isTopic(p.c)).toBe(true);
      expect(p.ipa).toBeTruthy();
      expect(p.ex.length).toBeGreaterThanOrEqual(2);
      expect(p.en).toMatch(/^[A-Z]/);
      expect(p.en).not.toMatch(/\[|someone|something/);
    }
  });
  it("never comes from the same topic two days running", () => {
    const o = dailyOrder(PH);
    for (let i = 1; i < o.length; i++) expect(o[i].c).not.toBe(o[i - 1].c);
  });
  it("doesn't repeat until the whole pool has been shown", () => {
    const o = dailyOrder(PH);
    expect(o.length).toBeGreaterThan(300);
    expect(new Set(o.map((p) => p.id)).size).toBe(o.length);
    expect(phraseOn(PH, day(2026, 1, 1)).id).toBe(phraseOn(PH, new Date(day(2026, 1, 1).getTime() + o.length * 864e5)).id);
  });
  it("is the same for the same date and `back` counts days before it", () => {
    expect(phraseOn(PH, day(2026, 12, 19), 1).id).toBe(phraseOn(PH, day(2026, 12, 18)).id);
    expect(dayNo(day(2026, 12, 19)) - dayNo(day(2026, 12, 18))).toBe(1);
  });
  it("leaves phrasal verbs, collections and templates out", () => {
    expect(PH.filter((p) => p.c === PV_CAT).some(goodDaily)).toBe(false);
    expect(isTopic("thanhngu")).toBe(false);
  });
  it("labels the day", () => {
    expect(dayLabel(day(2026, 12, 19), 0)).toEqual(["Câu hôm nay", " · 19/12"]);
    expect(dayLabel(day(2026, 12, 19), 1)).toEqual(["Câu hôm qua", " · 18/12"]);
    expect(dayLabel(day(2026, 1, 1), 3)).toEqual(["Câu ngày", " 29/12"]);
  });
  it("card: the answer, an example counter and no 'next day' on today", () => {
    const p = phraseOn(PH, day(2026, 12, 19));
    const h = todayCard(p, { d: day(2026, 12, 19), ex: 1 });
    expect(h).toContain('class="td-ans"');
    expect(h).toContain(`2/${p.ex.length}`);
    expect(h).toMatch(/data-td-day="-1"[^>]*disabled/);
    expect(h).not.toMatch(/data-td-day="1"[^>]*disabled/);
  });
});

describe("Gợi ý hôm nay", () => {
  const names = new Map(data.categories.map((c) => [c.id, c.name]));
  const today = phraseOn(PH, day(2026, 12, 19));
  const picks = (o = {}) => picksFor(PH, today, { d: day(2026, 12, 19), names, ...o });

  it("is a mix: two from today's topic, a phrasal verb, a collection entry, another topic", () => {
    const l = picks();
    expect(l.map((x) => x.kind)).toEqual(["topic", "topic", "pv", "col", "other"]);
    expect(l[0].p.c).toBe(today.c);
    expect(l[2].p.c).toBe(PV_CAT);
    expect(isTopic(l[4].p.c)).toBe(true);
    expect(l[4].p.c).not.toBe(today.c);
    expect(new Set(l.map((x) => x.p.id)).size).toBe(5);
    expect(l.some((x) => x.p.id === today.id)).toBe(false);
  });
  it("skips saved entries and changes with 'Đổi gợi ý'", () => {
    const l = picks();
    const again = picks({ saved: l.map((x) => x.p.id) });
    expect(again.some((x) => l.some((y) => y.p.id === x.p.id))).toBe(false);
    expect(picks({ round: 1 }).map((x) => x.p.id)).not.toEqual(l.map((x) => x.p.id));
    expect(picks().map((x) => x.p.id)).toEqual(l.map((x) => x.p.id));
  });
  it("puts reviews due first and keeps five rows", () => {
    const h = picksHtml(picks(), 3);
    expect(h.indexOf("3 câu đến hạn")).toBeLessThan(h.indexOf('class="pick"'));
    expect(h.match(/<li class="pick/g).length).toBe(5);
  });
});
