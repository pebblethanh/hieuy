/* Ranked search. Every word of the query must appear somewhere in the entry (accents and
   punctuation ignored); results are then ordered by where it matched, best first:
   exact headword or meaning → starts with → whole words → similar phrases → notes/examples. */
import { norm } from "./text.js";

const cache = new WeakMap();
function fields(p) {
  let f = cache.get(p);
  if (!f) {
    f = {
      en: norm(p.en), vi: norm(p.vi), sim: (p.sim || []).map(norm).join(" | "),
      rest: norm([p.use].concat((p.ex || []).map((e) => e.join(" "))).join(" ")),
    };
    cache.set(p, f);
  }
  return f;
}
const hasWord = (hay, w) => (" " + hay + " ").includes(" " + w + " ");
const hasPrefix = (hay, w) => (" " + hay).includes(" " + w);

function score(p, q, words) {
  const f = fields(p);
  const all = f.en + " " + f.vi + " " + f.sim + " " + f.rest;
  if (!words.every((w) => all.includes(w))) return 0;
  if (f.en === q) return 100;
  if (f.vi === q) return 96;
  if (f.en.startsWith(q)) return 88;
  if (f.vi.startsWith(q)) return 84;
  if (words.every((w) => hasWord(f.en, w))) return 76;
  if (words.every((w) => hasWord(f.vi, w))) return 72;
  if (words.every((w) => hasPrefix(f.en, w) || hasPrefix(f.vi, w))) return 64;
  if (f.en.includes(q) || f.vi.includes(q)) return 56;
  if (words.every((w) => f.en.includes(w) || f.vi.includes(w))) return 48;
  if (words.every((w) => hasPrefix(f.sim, w))) return 36;
  if (f.sim.includes(q)) return 32;
  return words.every((w) => hasPrefix(f.rest, w)) ? 20 : 10;
}

export function search(entries, query) {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(" ");
  return entries
    .map((p, i) => ({ p, i, s: score(p, q, words) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}
