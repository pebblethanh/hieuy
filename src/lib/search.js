/* Ranked search. Every word of the query must appear somewhere in the entry (accents and
   punctuation ignored); results are then ordered by where it matched, best first:
   exact headword or meaning → starts with → whole words → similar phrases → notes/examples.
   The meaning includes the other ways Vietnamese people say it (alts).
   Words typed WITH accents must match those accents ("bận" doesn't find "bạn"); words typed
   without accents match anything ("ban" finds both). */
import { norm, fold } from "./text.js";

/** A word's accent marks, order-free, so "hoà" and "hòa" (old/new tone placement) are equal. */
function marks(w) {
  const m = w.normalize("NFD").replace(/[^̀-ͯ]/g, "").split("").sort().join("");
  return m + (/[đ]/.test(w) ? "đ" : "");
}
const tokens = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/['’]/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const accented = (w) => fold(w) !== w;

/* Teen code and chat shorthand → the full word, so "khum hiểu" finds "không hiểu".
   Applied only to words typed without accents ("hong" → không, but "hóng" stays hóng),
   plus a few accented spellings that are only ever teen code. */
const TEEN = {
  khum: "khong", ko: "khong", k: "khong", kh: "khong", hok: "khong", hem: "khong", hong: "khong", hk: "khong",
  j: "gi", z: "vay", dz: "vay", dc: "duoc", bik: "biet", ntn: "nhu the nao", mn: "moi nguoi", mng: "moi nguoi",
  r: "roi", trc: "truoc", ng: "nguoi", ny: "nguoi yeu", cx: "cung", nma: "nhung ma", nx: "nua", bh: "bao gio",
  thik: "thich", iu: "yeu", sr: "sorry",
};
const TEEN_ACCENTED = { "bít": "biet", "đc": "duoc", "hông": "khong", "zậy": "vay", "zị": "vay" };
const expand = (t) => TEEN_ACCENTED[t] || (accented(t) ? null : TEEN[norm(t)]) || null;

const cache = new WeakMap();
function fields(p) {
  let f = cache.get(p);
  if (!f) {
    const vis = [p.vi].concat(p.alts || []);
    // A set (ladder, word family, confused pair) is found by any of its words and their meanings.
    const items = p.items || [];
    const more = items.flatMap((x) => [x.vi, x.note, x.rule, ...(x.ex || [])]).concat((p.mistakes || []).flat()).filter(Boolean);
    const text = [p.en, ...vis, ...(p.sim || []), p.use, ...items.map((x) => x.w), ...more].concat((p.ex || []).map((e) => e.join(" "))).join(" ");
    f = {
      en: norm(p.en), vis: vis.map(norm), sim: (p.sim || []).map(norm).join(" | "),
      items: items.map((x) => norm(x.w)).join(" | "),
      rest: norm([p.use, ...more].concat((p.ex || []).map((e) => e.join(" "))).join(" ")),
      toks: [...new Set(tokens(text))].filter(accented).map((t) => [fold(t), marks(t)]),
    };
    f.vi = f.vis.join(" | ");
    cache.set(p, f);
  }
  return f;
}
const hasWord = (hay, w) => (" " + hay + " ").includes(" " + w + " ");
const hasPrefix = (hay, w) => (" " + hay).includes(" " + w);

function score(p, q, words, strict) {
  const f = fields(p);
  const all = f.en + " " + f.vi + " " + f.sim + " " + f.items + " " + f.rest;
  if (!words.every((w) => all.includes(w))) return 0;
  if (!strict.every(([b, m]) => f.toks.some(([tb, tm]) => tm === m && tb.startsWith(b)))) return 0;
  // the main meaning scores a little above the alternative ways of saying it
  const vi = (test, s) => { const k = f.vis.findIndex(test); return k < 0 ? 0 : k === 0 ? s : s - 2; };
  if (f.en === q) return 100;
  let s = vi((v) => v === q, 96); if (s) return s;
  if (f.en.startsWith(q)) return 88;
  if ((s = vi((v) => v.startsWith(q), 84))) return s;
  if (words.every((w) => hasWord(f.en, w))) return 76;
  if (f.items && words.every((w) => hasWord(f.items, w))) return 74;
  if ((s = vi((v) => words.every((w) => hasWord(v, w)), 72))) return s;
  if (words.every((w) => hasPrefix(f.en, w) || hasPrefix(f.vi, w))) return 64;
  if (f.en.includes(q) || f.vi.includes(q)) return 56;
  if (words.every((w) => f.en.includes(w) || f.vi.includes(w))) return 48;
  if (words.every((w) => hasPrefix(f.sim, w))) return 36;
  if (f.sim.includes(q)) return 32;
  return words.every((w) => hasPrefix(f.rest, w)) ? 20 : 10;
}

export function search(entries, query) {
  const toks = tokens(query);
  const q = norm(toks.map((t) => expand(t) || t).join(" "));
  if (!q) return [];
  const words = q.split(" ");
  const strict = toks.filter((t) => accented(t) && !expand(t)).map((t) => [fold(t), marks(t)]);
  return entries
    .map((p, i) => ({ p, i, s: score(p, q, words, strict) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}
