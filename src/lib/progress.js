/* Ôn tập progress kept on this device: XP per day, the daily goal, the streak, the sound switch.
   Stored as one JSON value (`hieuy:progress`): { days: { "YYYY-MM-DD": xp }, goal, best, sound }.
   Pure functions; the page reads and writes it with load()/save(). Not synced to the account. */
import { dayStr, addDays } from "./srs.js";

export const KEY = "hieuy:progress";
export const GOALS = [
  { xp: 20, name: "Thong thả", note: "khoảng 1 bài một ngày" },
  { xp: 50, name: "Đều đặn", note: "khoảng 3 bài" },
  { xp: 100, name: "Chăm chỉ", note: "khoảng 6 bài" },
];
const KEEP_DAYS = 120;

/** XP for one lesson: 1 per right answer (retries too), 2 for a clean match round,
    5 for finishing, 3 more with nothing missed. */
export const XP = { right: 1, match: 2, done: 5, perfect: 3 };
export function lessonXp({ right = 0, cleanMatch = 0, perfect = false }) {
  return right * XP.right + cleanMatch * XP.match + XP.done + (perfect ? XP.perfect : 0);
}

export function blank() {
  return { days: {}, goal: 20, best: 0, sound: true };
}
/** A stored value made safe: unknown fields dropped, bad ones reset. */
export function clean(v) {
  const out = blank();
  if (!v || typeof v !== "object") return out;
  if (v.days && typeof v.days === "object")
    for (const [d, n] of Object.entries(v.days)) if (/^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(n) && n > 0) out.days[d] = Math.round(n);
  if (GOALS.some((g) => g.xp === v.goal)) out.goal = v.goal;
  if (Number.isFinite(v.best) && v.best > 0) out.best = Math.round(v.best);
  if (v.sound === false) out.sound = false;
  return out;
}

/** Consecutive days with XP, ending today, or yesterday when today has none yet. */
export function streak(p, today = dayStr()) {
  let d = p.days[today] ? today : addDays(today, -1), n = 0;
  while (p.days[d]) { n++; d = addDays(d, -1); }
  return n;
}
/** The streak is alive but nothing has been learned today. */
export const atRisk = (p, today = dayStr()) => !p.days[today] && streak(p, today) > 0;

/** Add XP to today. Returns the new progress and what changed, for the end screen. */
export function addXp(p, xp, today = dayStr()) {
  const before = p.days[today] || 0, streak0 = streak(p, today);
  const days = { ...p.days, [today]: before + xp };
  // forget days long gone
  const oldest = addDays(today, -KEEP_DAYS);
  for (const d of Object.keys(days)) if (d < oldest) delete days[d];
  const next = { ...p, days };
  const s = streak(next, today);
  next.best = Math.max(p.best || 0, s);
  return {
    p: next,
    today: before + xp,
    goalHit: before < p.goal && before + xp >= p.goal,
    streak: s,
    streakUp: s > streak0,
  };
}

/** The last 7 days, oldest first, for the week strip. */
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export function week(p, today = dayStr()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const [y, m, dd] = d.split("-").map(Number);
    const xp = p.days[d] || 0;
    return { d, label: WD[new Date(y, m - 1, dd).getDay()], xp, hit: xp >= p.goal, today: d === today };
  });
}

export function load(storage = globalThis.localStorage) {
  try { return clean(JSON.parse(storage.getItem(KEY) || "null")); } catch { return blank(); }
}
export function save(p, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: progress lives for this page only */ }
}
