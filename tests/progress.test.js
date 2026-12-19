/* Ôn tập progress on the device: XP, daily goal, streak (src/lib/progress.js). */
import { describe, it, expect } from "vitest";
import { blank, clean, streak, atRisk, addXp, week, lessonXp, load, save, merge, setting, sameStats, keyOf, LEGACY_KEY, loadLegacy, totalXp, XP } from "../src/lib/progress.js";
import { todayHtml, pathHtml, deckHtml, endHtml } from "../src/lib/lesson-views.js";
import data from "./fixtures/phrases.json";

const T = "2026-12-19"; // a Saturday
const withDays = (days, extra = {}) => ({ ...blank(), days, ...extra });

describe("XP for a lesson", () => {
  it("counts right answers, a clean match round, finishing and a perfect run", () => {
    expect(lessonXp({ right: 10, cleanMatch: 1, perfect: true })).toBe(10 * XP.right + XP.match + XP.done + XP.perfect);
    expect(lessonXp({ right: 0 })).toBe(XP.done);
  });
});

describe("streak", () => {
  it("counts days in a row ending today", () => {
    expect(streak(withDays({ [T]: 5, "2026-12-18": 9, "2026-12-17": 3, "2026-12-15": 4 }), T)).toBe(3);
  });
  it("still counts from yesterday before today's first lesson, and says it is at risk", () => {
    const p = withDays({ "2026-12-18": 9, "2026-12-17": 3 });
    expect(streak(p, T)).toBe(2);
    expect(atRisk(p, T)).toBe(true);
  });
  it("is gone after a missed day", () => {
    const p = withDays({ "2026-12-17": 3 });
    expect(streak(p, T)).toBe(0);
    expect(atRisk(p, T)).toBe(false);
  });
  it("crosses months and years", () => {
    expect(streak(withDays({ "2027-01-01": 1, "2026-12-31": 1, "2026-12-30": 1 }), "2027-01-01")).toBe(3);
  });
});

describe("adding XP", () => {
  it("adds to today, reports a goal reached once and a longer streak", () => {
    const p = withDays({ "2026-12-18": 30 }, { goal: 20 });
    const a = addXp(p, 12, T);
    expect(a.today).toBe(12);
    expect(a.goalHit).toBe(false);
    expect(a.streakUp).toBe(true);
    expect(a.streak).toBe(2);
    const b = addXp(a.p, 10, T);
    expect(b.goalHit).toBe(true);
    expect(b.streakUp).toBe(false);
    expect(addXp(b.p, 10, T).goalHit).toBe(false); // already reached
    expect(b.p.best).toBe(2);
  });
  it("forgets days older than four months", () => {
    const r = addXp(withDays({ "2026-01-01": 5 }), 3, T);
    expect(Object.keys(r.p.days)).toEqual([T]);
  });
});

describe("the week strip", () => {
  it("shows the last 7 days with weekday labels, today last", () => {
    const w = week(withDays({ [T]: 25, "2026-12-14": 4 }, { goal: 20 }), T);
    expect(w).toHaveLength(7);
    expect(w[6]).toMatchObject({ d: T, label: "T7", hit: true, today: true });
    expect(w[1]).toMatchObject({ d: "2026-12-14", label: "T2", xp: 4, hit: false });
  });
});

describe("stored value", () => {
  it("drops bad fields", () => {
    expect(clean({ days: { [T]: 5, bad: 3, "2026-12-18": -1 }, goal: 33, best: "x", sound: false, speak: "yes", setAt: -4 })).toEqual({ days: { [T]: 5 }, goal: 20, best: 0, sound: false, speak: false, setAt: 0 });
    expect(clean({ speak: true, setAt: 99 })).toMatchObject({ speak: true, setAt: 99 });
    expect(clean(null)).toEqual(blank());
  });
  it("keeps each account's progress apart, and nothing without one", () => {
    const m = new Map();
    const st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
    save({ ...blank(), goal: 50, days: { [T]: 7 } }, "a", st);
    expect(JSON.parse(m.get(keyOf("a"))).goal).toBe(50);
    expect(load("a", st).days[T]).toBe(7);
    expect(load("b", st)).toEqual(blank());
    save({ ...blank(), days: { [T]: 3 } }, null, st);
    expect(m.size).toBe(1);
    expect(load(null, st)).toEqual(blank());
    expect(load("a", { getItem: () => "{oops" })).toEqual(blank());
  });
  it("offers progress saved before accounts were required, if there is any", () => {
    const m = new Map([[LEGACY_KEY, JSON.stringify({ days: { [T]: 12, "2026-12-18": 4 }, best: 2 })]]);
    const st = { getItem: (k) => m.get(k) ?? null };
    expect(totalXp(loadLegacy(st))).toBe(16);
    expect(loadLegacy({ getItem: () => JSON.stringify(blank()) })).toBe(null);
    expect(loadLegacy({ getItem: () => null })).toBe(null);
  });
});

describe("syncing with the account", () => {
  const local = { ...blank(), days: { [T]: 10, "2026-12-17": 4 }, best: 3, goal: 50, setAt: 200, speak: true };
  it("keeps the bigger XP of each day and the best streak of either", () => {
    const m = merge(local, { days: { [T]: 6, "2026-12-16": 8 }, best: 5, goal: 20, setAt: 100 });
    expect(m.days).toEqual({ [T]: 10, "2026-12-17": 4, "2026-12-16": 8 });
    expect(m.best).toBe(5);
  });
  it("takes the settings changed last", () => {
    expect(merge(local, { goal: 100, sound: false, setAt: 100 })).toMatchObject({ goal: 50, sound: true, setAt: 200 });
    expect(merge(local, { goal: 100, sound: false, setAt: 300 })).toMatchObject({ goal: 100, sound: false, setAt: 300 });
  });
  it("keeps this device's speaking switch and needs no account row", () => {
    expect(merge(local, { setAt: 900 }).speak).toBe(true);
    expect(merge(local, null)).toBe(local);
  });
  it("notes when a setting changed", () => {
    expect(setting(local, { goal: 20 }, 555)).toMatchObject({ goal: 20, setAt: 555, best: 3 });
  });
  it("sees the same stats whatever order the days come in", () => {
    const flipped = { ...local, days: { "2026-12-17": 4, [T]: 10 } };
    expect(sameStats(local, flipped)).toBe(true);
    expect(sameStats(local, { ...flipped, best: 4 })).toBe(false);
    expect(sameStats(local, null)).toBe(false);
  });
});

describe("start screen pieces", () => {
  const t = { xp: 8, goal: 20, streak: 3, best: 5, risk: false, week: week(withDays({ [T]: 8 }), T), sound: true, goals: [{ xp: 20, name: "a", note: "" }, { xp: 50, name: "b", note: "" }], setOpen: false };
  it("shows XP to go, the streak and the best one", () => {
    const html = todayHtml(t);
    expect(html).toContain("Còn 12 XP");
    expect(html).toContain("<b>3</b> ngày liên tiếp");
    expect(html).toContain("Kỷ lục 5 ngày");
    expect(html).toContain('data-goal="20" aria-pressed="true"');
  });
  it("asks to keep a streak at risk", () => {
    expect(todayHtml({ ...t, xp: 0, risk: true })).toContain("giữ chuỗi 3 ngày");
  });
  it("lists every unit in the panel, grouped", () => {
    const units = [{ key: "t:a", name: "A", group: "topic" }, { key: "pv", name: "Cụm động từ", group: "pv" }, { key: "c:x", name: "X", group: "col" }];
    const html = deckHtml("c:x", [], units, true);
    expect(html).toContain('id="rv-menu"');
    expect(html).toContain("Bộ sưu tập");
    expect(html).toContain('data-ds="c:x" aria-pressed="true"');
    expect(html).toContain("rv-more on"); // the picked unit names the button
    expect(deckHtml("all", [], units, false)).not.toContain("rv-menu\"");
  });
  it("shows started units and the next new one, the rest behind a button", () => {
    const units = Array.from({ length: 12 }, (_, i) => ({ key: `t:${i}`, name: `U${i}`, total: 10, seen: i === 9 ? 3 : 0, learned: 0 }));
    const html = pathHtml(units, "all");
    expect(html).toContain(">U9<");
    expect(html).toContain(">U0<");
    expect(html).not.toContain(">U7<");
    expect(html).toContain("Xem toàn bộ lộ trình (12 chặng)");
    expect(pathHtml(units, "all", true)).toContain(">U7<");
  });
  it("celebrates a goal reached and a longer streak at the end", () => {
    const html = endHtml({ right: 9, total: 10, secs: 70, phrases: data.entries.slice(0, 2), missed: new Set(), xp: { got: 17, today: 22, goal: 20, streak: 4, streakUp: true, goalHit: true } });
    expect(html).toContain("+17");
    expect(html).toContain("Đạt mục tiêu hôm nay!");
    expect(html).toContain("Chuỗi 4 ngày!");
    expect(html).toContain('class="cf"');
  });
});
