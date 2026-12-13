/* Spaced repetition, Leitner style. Each card has a box 0–5 and a due date.
   "Nhớ rồi" moves it up a box and pushes the due date out (1, 3, 7, 16, 35 days);
   "Chưa nhớ" sends it back to box 0, due again today. A card in box 4+ counts as learned. */

export const INTERVALS = [0, 1, 3, 7, 16, 35];
export const LEARNED_BOX = 4;
export const NEW_PER_DAY = 10;

export function dayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  return dayStr(new Date(y, m - 1, d + n));
}

/** New { b, d } after answering. */
export function grade(card, knew, today = dayStr()) {
  if (!knew) return { b: 0, d: today };
  const b = Math.min((card ? card.b : 0) + 1, INTERVALS.length - 1);
  return { b, d: addDays(today, INTERVALS[b]) };
}

/** Today's queue for a set of entry ids: due cards (oldest first), then up to `newLimit` unseen ones. */
export function queue(ids, review, today = dayStr(), newLimit = NEW_PER_DAY) {
  const due = [], fresh = [];
  ids.forEach((id) => {
    const r = review[id];
    if (!r) fresh.push(id);
    else if (r.d <= today) due.push(id);
  });
  due.sort((a, b) => (review[a].d < review[b].d ? -1 : review[a].d > review[b].d ? 1 : review[a].b - review[b].b));
  return due.concat(fresh.slice(0, newLimit));
}

export function stats(ids, review, today = dayStr()) {
  let learned = 0, due = 0, seen = 0;
  ids.forEach((id) => {
    const r = review[id];
    if (!r) return;
    seen++;
    if (r.b >= LEARNED_BOX) learned++;
    if (r.d <= today) due++;
  });
  return { total: ids.length, seen, learned, due, unseen: ids.length - seen };
}
