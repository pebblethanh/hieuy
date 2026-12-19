/* Ranked search. Every main word of the query must start a word somewhere in the entry (accents
   and punctuation ignored; small filler words like "đang", "quá", "I'm" may be missing); results
   are then ordered by where it matched, best first (see tier()). searchPlus() also fixes typos
   and finds near misses when nothing matches.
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

/* Small words that carry little meaning in a search ("đang buồn", "mệt quá", "I'm so tired"): an
   entry doesn't need them to match, but ranks higher when it has them. Typed with accents, only
   that exact spelling counts as one ("qua" and "quá" are fillers; "qua" typed as "qủa" isn't). */
const FILLERS = new Set(("dang rat qua lam bi thi la ma a nhe nha nhi roi cai cua nhung cac mot nay kia do that hoi cuc sieu " +
  "minh toi to em anh ban oi day vay voi duoc khong chua co vi " +
  "i im a an the it its to so very really just of my me for being").split(" "));
const FILLERS_ACC = new Set("đang rất quá lắm bị thì là mà à ạ nhé nha nhỉ rồi cái của những các một này kia đó thật hơi cực siêu mình tôi tớ em anh bạn ơi đấy vậy với được không chưa có vì".split(" "));
// "không", "chưa", "có", "được" change the meaning, so they only count as filler next to other words;
// a query of fillers alone ("không có") still needs all of them.
const isFiller = (t, w) => FILLERS.has(w) && (!accented(t) || FILLERS_ACC.has(t));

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
      use: norm([p.use, ...more].join(" ")),
      ex: norm((p.ex || []).map((e) => e.join(" ")).join(" ")),
      toks: [...new Set(tokens(text))].filter(accented).map((t) => [fold(t), marks(t)]),
    };
    f.vi = f.vis.join(" | ");
    f.head = f.en + " | " + f.vi + " | " + f.items;
    f.all = f.head + " | " + f.sim + " | " + f.use + " | " + f.ex;
    cache.set(p, f);
  }
  return f;
}
const hasWord = (hay, w) => (" " + hay + " ").includes(" " + w + " ");
const hasPrefix = (hay, w) => (" " + hay).includes(" " + w);

/* How well the words match, best first: exact headword or meaning → starts with → whole words →
   word beginnings in the headword or meaning → similar phrases → the usage note → only in the
   examples. Words match whole words or the beginning of one, never the middle ("qua" is not
   found inside "quan"). */
function tier(f, q, words) {
  const vi = (test, s) => { const k = f.vis.findIndex(test); return k < 0 ? 0 : k === 0 ? s : s - 2; };
  if (f.en === q) return 100;
  let s = vi((v) => v === q, 96); if (s) return s;
  if (f.en.startsWith(q + " ") || f.en === q) return 88;
  if ((s = vi((v) => v.startsWith(q + " "), 84))) return s;
  if (f.en.startsWith(q)) return 80;
  if ((s = vi((v) => v.startsWith(q), 78))) return s;
  if (words.every((w) => hasWord(f.en, w))) return 76;
  if (f.items && words.every((w) => hasWord(f.items, w))) return 74;
  if ((s = vi((v) => words.every((w) => hasWord(v, w)), 72))) return s;
  if ((s = vi((v) => hasPrefix(v, q), 66))) return s;
  if (words.every((w) => hasPrefix(f.en, w))) return 64;
  if ((s = vi((v) => words.every((w) => hasPrefix(v, w)), 62))) return s;
  if (words.every((w) => hasPrefix(f.head, w))) return 48;
  if (words.every((w) => hasPrefix(f.head, w) || hasPrefix(f.sim, w))) return 34;
  if (words.every((w) => hasPrefix(f.head, w) || hasPrefix(f.sim, w) || hasPrefix(f.use, w))) return 20;
  return words.every((w) => hasPrefix(f.all, w)) ? 8 : 0;
}

/** The query as words: teen code expanded, each marked filler or not, and the accents it must keep. */
function parse(query) {
  const out = [];
  for (const t of tokens(query)) {
    const ex = expand(t);
    if (ex) { for (const w of ex.split(" ")) out.push({ t: w, w, filler: false, strict: null }); continue; }
    const w = norm(t);
    if (!w) continue;
    for (const part of w.split(" ")) out.push({ t, w: part, filler: isFiller(t, part), strict: accented(t) ? [fold(t), marks(t)] : null });
  }
  if (out.every((x) => x.filler)) out.forEach((x) => (x.filler = false));
  return out;
}

function scored(entries, parts) {
  if (!parts.length) return [];
  const q = parts.map((x) => x.w).join(" ");
  const need = parts.filter((x) => !x.filler);
  const rq = need.map((x) => x.w).join(" "), rw = need.map((x) => x.w);
  const strict = need.filter((x) => x.strict).map((x) => x.strict);
  const fill = parts.filter((x) => x.filler);
  // Only the last word may be unfinished (people type as they search); the others, and any
  // word of one or two letters, must match a whole word.
  const last = parts[parts.length - 1];
  const found = (hay, x) => (x === last && (x.w.length > 2 || parts.length > 1) ? hasPrefix(hay, x.w) : hasWord(hay, x.w));
  const out = [], loose = [];
  entries.forEach((p, i) => {
    const f = fields(p);
    if (!need.every((x) => found(f.all, x))) return;
    if (!strict.every(([b, m]) => f.toks.some(([tb, tm]) => tm === m && tb.startsWith(b)))) return;
    // The whole query (fillers too) beats just its main words. An entry missing a filler gets in
    // when its main words open its headword or meaning ("đang buồn" finds "bummed": buồn), or,
    // if nothing has every word, when they are in its headword, meanings or similar phrases.
    let s = tier(f, rq, rw);
    let all = true;
    if (fill.length) {
      all = fill.every((x) => found(f.all, x));
      s = all ? Math.max(tier(f, q, parts.map((x) => x.w)), s - 4) : s - 4;
    }
    if (s <= 0) return;
    // Fillers it does have break ties: "mệt quá" puts the entry that says "quá" first.
    s += fill.filter((x) => found(f.head, x)).length * 0.5;
    (all || s >= 74 ? out : loose).push({ p, i, s });
  });
  if (!out.length) out.push(...loose.filter((x) => x.s >= 30));
  out.sort((a, b) => b.s - a.s || a.i - b.i);
  // With enough real matches, leave out the ones found only inside an example sentence.
  const strong = out.filter((x) => x.s >= 20);
  return strong.length >= 5 ? strong : out;
}

export function search(entries, query) {
  return scored(entries, parse(query)).map((x) => x.p);
}

/* ---------- typos ----------
   Every word in the dictionary (headwords, meanings, similar phrases, set words), folded, with
   the spelling to show and how often it appears. A query word that starts no word at all is
   matched to the nearest one: one slip for short words, two for longer ones; letters swapped
   count as one slip ("gpa" → "gấp"). */
const vocabs = new WeakMap();
function vocab(entries) {
  let v = vocabs.get(entries);
  if (v) return v;
  const words = new Map(), known = new Set();
  for (const p of entries) {
    const f = fields(p);
    for (const w of f.all.split(/[ |]+/)) if (w) known.add(w);
    const shown = [p.en, p.vi, ...(p.alts || []), ...(p.sim || []), ...(p.items || []).map((x) => x.w)].join(" ");
    for (const t of tokens(shown)) {
      const k = norm(t);
      if (k.length < 2 || k.includes(" ")) continue;
      const e = words.get(k) || { n: 0, forms: new Map() };
      e.n++;
      e.forms.set(t, (e.forms.get(t) || 0) + 1);
      words.set(k, e);
    }
  }
  const list = [...words].map(([k, e]) => ({ k, n: e.n, forms: [...e.forms].sort((a, b) => b[1] - a[1]).map((x) => x[0]), abc: [...k].sort().join("") }));
  // A query word is known if some word in the dictionary starts with it.
  const sorted = [...known].sort();
  const isKnown = (w) => {
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < w) lo = m + 1; else hi = m; }
    return lo < sorted.length && sorted[lo].startsWith(w);
  };
  v = { list, isKnown };
  vocabs.set(entries, v);
  return v;
}

/** Edit distance with swaps of neighbouring letters (optimal string alignment), stopping past `max`. */
export function slips(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      best = Math.min(best, d[i][j]);
    }
    if (best > max) return max + 1;
  }
  return d[a.length][b.length];
}

/* The nearest dictionary word; among equally near ones, the same accents, the same letters in another order
   ("gpa" → "gap"), then the same length, then the most common. */
function nearest(v, w, typed) {
  const max = w.length <= 4 ? 1 : 2, abc = [...w].sort().join("");
  // Typed with accents: a word that can be spelled with those accents comes first ("ơnn" → "ơn").
  const m = accented(typed) ? marks(typed) : null;
  const rank = (c) => [c.d, m && c.forms.some((f) => marks(f) === m) ? 0 : 1, c.abc === abc ? 0 : 1, Math.abs(c.k.length - w.length), -c.n];
  const better = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
  let best = null;
  for (const c of v.list) {
    if (Math.abs(c.k.length - w.length) > max) continue;
    const d = slips(w, c.k, max);
    if (d > max) continue;
    const cand = { ...c, d };
    if (!best || better(cand, best)) best = cand;
  }
  return best;
}
/** How to show a corrected word: unaccented if it was typed so, else the spelling whose accents match. */
function shownAs(c, typed) {
  if (!accented(typed)) return c.k;
  const m = marks(typed);
  return c.forms.find((f) => accented(f) && marks(f) === m) || c.forms.find(accented) || c.k;
}

/* Words that mean the same in everyday Vietnamese, tried only when a search finds little
   ("xin lỗi vì đến muộn" also finds "tới trễ"). Folded; each group lists the words of one meaning. */
const SAME = [["den", "toi"], ["muon", "tre"], ["nhanh", "le"], ["dep", "xinh"], ["gian", "buc"], ["chan", "ngan"],
  ["met", "duoi"], ["xem", "coi"], ["noi", "bao"], ["ngay", "lien"], ["thich", "me"], ["so", "ngai"], ["hieu", "biet"]];
const SAME_OF = new Map(SAME.flatMap((g) => g.map((w) => [w, g.filter((x) => x !== w)])));

function withSynonyms(entries, parts, res) {
  const opts = parts.map((x) => [x, ...(x.filler ? [] : (SAME_OF.get(x.w) || []).map((w) => ({ t: w, w, filler: false, strict: null })))]);
  if (opts.every((o) => o.length === 1)) return res;
  // Every mix of the words and their synonyms, up to a few dozen.
  let mixes = [[]];
  for (const o of opts) mixes = mixes.flatMap((m) => o.map((x) => [...m, x])).slice(0, 32);
  const best = new Map(res.map((x) => [x.p, x]));
  for (const m of mixes.slice(1)) {
    for (const x of scored(entries, m)) {
      const y = { ...x, s: x.s - 2 };
      if (!best.has(x.p) || best.get(x.p).s < y.s) best.set(x.p, y);
    }
  }
  return [...best.values()].sort((a, b) => b.s - a.s || a.i - b.i);
}

/**
 * Search, and help when it finds nothing:
 *  - `hits`: the entries, best first, and `scores` alongside them;
 *  - `fixed`: when a word looked like a typo and nothing matched, the corrected query (its
 *    results are the hits) — show "Đang hiện kết quả cho …";
 *  - `near`: when still nothing, entries that match most of the words.
 *  - `words`: the words to highlight in the results.
 */
export function searchPlus(entries, query) {
  let parts = parse(query);
  let res = scored(entries, parts), fixed = null;
  if (!res.length && parts.length) {
    const v = vocab(entries);
    let changed = false;
    const shown = [];
    const fixedParts = parts.map((x) => {
      if (x.w.length < 3 || v.isKnown(x.w)) { shown.push(x.t); return x; }
      const c = nearest(v, x.w, x.t);
      if (!c) { shown.push(x.t); return x; }
      changed = true;
      shown.push(shownAs(c, x.t));
      return { t: c.k, w: c.k, filler: x.filler, strict: null };
    });
    if (changed) {
      const r2 = scored(entries, fixedParts);
      if (r2.length) { res = r2; parts = fixedParts; fixed = shown.join(" "); }
    }
  }
  if (res.length < 3) res = withSynonyms(entries, parts, res);
  let near = [];
  const need = parts.filter((x) => !x.filler);
  if (!res.length && need.length > 1) {
    // Entries that have most of the main words, in their headword, meanings or set words.
    near = entries.map((p, i) => {
      const f = fields(p);
      const n = need.filter((x) => hasPrefix(f.head, x.w)).length;
      return { p, i, n, s: n ? tier(f, need.filter((x) => hasPrefix(f.head, x.w)).map((x) => x.w).join(" "), need.filter((x) => hasPrefix(f.head, x.w)).map((x) => x.w)) : 0 };
    }).filter((x) => x.n >= Math.max(1, need.length - 1)).sort((a, b) => b.n - a.n || b.s - a.s || a.i - b.i).slice(0, 6).map((x) => x.p);
  }
  return { hits: res.map((x) => x.p), scores: res.map((x) => x.s), fixed, near, words: [...new Set(parts.map((x) => x.w))] };
}
