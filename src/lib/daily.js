/* Câu hôm nay and Gợi ý hôm nay: what to show on a given day. Pure functions: the build and the
   browser call them with the same entries and get the same answer for the same date.

   - The daily phrase comes from a pool of good "phrase of the day" entries: a full sentence from
     an everyday topic, with pronunciation and at least two examples, short enough to say in one breath
     and to fit the card, never a fill-in template. The pool is put in a fixed order (by a hash of each id, so adding
     entries later doesn't reshuffle the days already seen much) and then spread so that two days
     in a row never come from the same topic. A phrase comes back only after the whole pool.
   - The picks are a mix built around today's phrase: two more from its topic, one phrasal verb,
     one collection entry and one from another topic. Saved entries are skipped; `round` gives a
     fresh set ("Đổi gợi ý"). */
import { PV_CAT } from "./phrasal.js";
import { colById, hasSlots } from "./collections.js";

/** Days since 1970-01-01 for the visitor's local date. */
export function dayNo(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
}

/** A small, stable string hash (FNV-1a), for orderings that don't depend on list order. */
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  // Final mix (from MurmurHash3): ids that differ only at the end must still land far apart.
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

/** Is a category one of the everyday topics (not phrasal verbs, not a collection's own items)? */
export const isTopic = (c) => c !== PV_CAT && !colById(c);

/** Is this entry a good phrase of the day? */
export function goodDaily(p) {
  return isTopic(p.c) && !!p.ipa && Array.isArray(p.ex) && p.ex.length >= 2 &&
    p.en.length <= 32 && /^[A-Z]/.test(p.en) && !GENERIC.test(p.en) && !hasSlots(p.en) && !p.adv &&
    // Short enough for the card's one fixed size: the meaning and the shortest example.
    p.vi.length <= 48 && p.ex.some(([en, vi]) => en.length <= 56 && vi.length <= 56);
}
// "do someone a favor" is a pattern to learn, not a line to say today.
const GENERIC = /\b(someone|something|somebody|sb|sth|one's)\b/i;

const orders = new WeakMap();
/** The pool in day order: hashed, then spread so neighbours (and the wrap-around) differ in topic. */
export function dailyOrder(entries) {
  if (orders.has(entries)) return orders.get(entries);
  const pool = entries.filter((p) => goodDaily(p))
    .map((p) => [hash("day:" + p.id), p]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  // Greedy: take the next entry whose topic differs from the one before it.
  const out = [], rest = pool.slice();
  while (rest.length) {
    const prev = out[out.length - 1];
    let i = prev ? rest.findIndex((p) => p.c !== prev.c) : 0;
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  orders.set(entries, out);
  return out;
}

/** The phrase for a date (`back` days before it). */
export function phraseOn(entries, d = new Date(), back = 0) {
  const order = dailyOrder(entries);
  if (!order.length) return null;
  const n = dayNo(d) - back;
  return order[((n % order.length) + order.length) % order.length];
}

/** Pick one entry from a list for a day and round, skipping ids in `skip`. */
function choose(list, key, skip) {
  let best = null, bh = Infinity;
  for (const p of list) {
    if (skip.has(p.id)) continue;
    const h = hash(key + p.id);
    if (h < bh) { bh = h; best = p; }
  }
  return best;
}

/**
 * Today's suggestions: up to 5 { p, why, kind } built around `today` (the daily phrase).
 * `names`: topic id → name. `saved`: ids to leave out. `round`: 0 for the day's set, 1, 2, ... for
 * "Đổi gợi ý". Each slot falls back to any topic sentence when its own kind runs out.
 */
export function picksFor(entries, today, { d = new Date(), names = new Map(), saved = [], round = 0 } = {}) {
  const skip = new Set(saved);
  if (today) skip.add(today.id);
  const key = `pick:${dayNo(d)}:${round}:`;
  const usable = (p) => !hasSlots(p.en) || (Array.isArray(p.items) && p.items.length);
  const topic = today ? entries.filter((p) => p.c === today.c && usable(p)) : [];
  const pv = entries.filter((p) => p.c === PV_CAT);
  const col = entries.filter((p) => colById(p.c) && usable(p));
  const other = entries.filter((p) => isTopic(p.c) && (!today || p.c !== today.c) && usable(p));
  const tn = today ? names.get(today.c) || "" : "";
  const slots = [
    [topic, "topic", () => `Cùng chủ đề${tn ? " · " + tn : ""}`],
    [topic, "topic", () => `Cùng chủ đề${tn ? " · " + tn : ""}`],
    [pv, "pv", () => "Cụm động từ"],
    [col, "col", (p) => `Bộ sưu tập · ${colById(p.c).name}`],
    [other, "other", (p) => `Chủ đề khác${names.get(p.c) ? " · " + names.get(p.c) : ""}`],
  ];
  const out = [];
  slots.forEach(([list, kind, why], i) => {
    let p = choose(list, key + i + ":", skip), k = kind, w = why;
    if (!p) { p = choose(other, key + i + ":x:", skip); k = "other"; w = slots[4][2]; }
    if (!p) return;
    skip.add(p.id);
    out.push({ p, kind: k, why: w(p) });
  });
  return out;
}
