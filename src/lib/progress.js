/* Ôn tập progress: XP per day, the daily goal, the streak, the sound switch. Ôn tập needs an
   account, so progress belongs to one: stored per account on the device (`hieuy:progress:u:<id>`,
   removed on sign-out) as { days: { "YYYY-MM-DD": xp }, goal, best, sound, speak, setAt }, and
   kept in the account too (src/scripts/progress-sync.js, table learning_stats), merged with
   merge(). `speak` (Nói thử, which sends the voice to the browser's recogniser) stays on the
   device. Before accounts were required it was one value per device (`hieuy:progress`); that is
   offered to the next account that signs in there (see core.js), never added silently. */
import { dayStr, addDays } from "./srs.js";

export const LEGACY_KEY = "hieuy:progress";
export const keyOf = (uid) => `hieuy:progress:u:${uid}`;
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
  return { days: {}, goal: 20, best: 0, sound: true, speak: false, setAt: 0 };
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
  if (v.speak === true) out.speak = true;
  if (Number.isFinite(v.setAt) && v.setAt > 0) out.setAt = v.setAt;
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

/** The account's progress on this device (blank when not signed in). */
export function load(uid, storage = globalThis.localStorage) {
  if (!uid) return blank();
  try { return clean(JSON.parse(storage.getItem(keyOf(uid)) || "null")); } catch { return blank(); }
}
export function save(p, uid, storage = globalThis.localStorage) {
  if (!uid) return; // no account, nothing kept
  try { storage.setItem(keyOf(uid), JSON.stringify(p)); } catch { /* private mode: progress lives for this page only */ }
}
/** Progress saved before accounts were required, or null when there is none worth offering. */
export function loadLegacy(storage = globalThis.localStorage) {
  let p;
  try { p = clean(JSON.parse(storage.getItem(LEGACY_KEY) || "null")); } catch { return null; }
  return Object.keys(p.days).length || p.best ? p : null;
}
/** XP on all kept days. */
export const totalXp = (p) => Object.values(p.days).reduce((a, n) => a + n, 0);

/** Change a setting (goal, sound), noting when, so the newest choice wins across devices. */
export const setting = (p, change, now = Date.now()) => ({ ...p, ...change, setAt: now });

/** The account's copy and this device's, together: the larger XP of each day (on a day spent on
    two devices, the busier one counts), the best streak of either, and the settings changed
    last. `remote`:
    { days, goal, best, sound, setAt } or null. */
export function merge(local, remote) {
  if (!remote) return local;
  const r = clean(remote);
  const days = { ...local.days };
  for (const [d, n] of Object.entries(r.days)) days[d] = Math.max(days[d] || 0, n);
  const newer = r.setAt > local.setAt;
  return {
    ...local,
    days,
    best: Math.max(local.best, r.best),
    goal: newer ? r.goal : local.goal,
    sound: newer ? r.sound : local.sound,
    setAt: Math.max(local.setAt, r.setAt),
  };
}
/** Same content? (to skip a write that changes nothing) */
export const sameStats = (a, b) => !!a && !!b && sig(a) === sig(b);
// the database hands days back with its keys in its own order
const sig = (p) => JSON.stringify([Object.entries(p.days).sort(), p.goal, p.best, p.sound, p.setAt]);
