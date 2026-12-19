/* Ôn tập lessons: which phrases a lesson covers, and the exercises it asks about them.
   A lesson takes up to LESSON_SIZE phrases (due ones first, then new ones) and for each asks
   one "recognise" exercise (pick the English, or hear it and pick the meaning) and one "recall"
   exercise (the natural version, a blank in a real example, or building the sentence from tiles),
   with a new phrase shown first and a match-the-pairs round in the middle. No DOM here: the page
   (src/scripts/review.js) draws these with src/lib/lesson-views.js. */
import { queue, LEARNED_BOX } from "./srs.js";
import { sayText, hasSlots, slotPlain, colsOf, colById } from "./collections.js";
import { PV_CAT, pvParts, pvRegex } from "./phrasal.js";
import { fold } from "./text.js";

export const LESSON_SIZE = 5;

/** A small seeded random generator (mulberry32), so a lesson can be rebuilt and tested. */
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, r) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pickOne = (list, r) => list[Math.floor(r() * list.length)];

/* ---------- which phrases ---------- */

/** The phrases of the next lesson: due ones first, then up to `newBudget` new ones. */
export function nextPhrases(ids, review, today, newBudget, n = LESSON_SIZE) {
  return queue(ids, review, today, newBudget).slice(0, n);
}
/** Practice with nothing due: phrases already seen, the ones due soonest (or weakest) first. */
export function practicePhrases(ids, review, n = LESSON_SIZE) {
  return ids.filter((id) => review[id])
    .sort((a, b) => review[a].b - review[b].b || (review[a].d < review[b].d ? -1 : review[a].d > review[b].d ? 1 : 0))
    .slice(0, n);
}

/* ---------- text helpers ---------- */
const plain = (s) => slotPlain(String(s)).trim();
/** Words compared loosely: case, accents of quotes and punctuation do not count. */
export const normWords = (s) => String(s).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
export const sameWords = (a, b) => normWords(a).join(" ") === normWords(b).join(" ");
const words = (s) => String(s).trim().split(/\s+/);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- options ---------- */

/** Vietnamese end-of-sentence particles, accent-free. */
const VI_TAIL = new Set("a ha u nhe nha the vay chu co nhi ho hu oi ma sao chang di day kia".split(" "));

/** `n` other entries to offer next to `p`: same topic first, similar length, never one that could
    also be right (same text, listed as similar). */
function others(p, ctx, n, r, key = "en") {
  const bad = new Set([p.en, ...(p.sim || [])].map((x) => normWords(x).join(" ")));
  // Vietnamese: the meaning and its listed alternatives, accent-free and without end punctuation
  // and without the closing particles that do not change the meaning ("Đùa à?" = "Đùa hả?")
  const vk = (s) => {
    const w = fold(String(s)).replace(/[^\p{L}\p{N} ]+/gu, " ").trim().split(/\s+/);
    while (w.length > 1 && VI_TAIL.has(w[w.length - 1])) w.pop();
    return w.join(" ");
  };
  const badVi = new Set([p.vi, ...(p.alts || [])].map(vk));
  const ok = (q) => q.id !== p.id && !q.items && !hasSlots(q.en) && !bad.has(normWords(q.en).join(" ")) &&
    !badVi.has(vk(q.vi)) && !(q.alts || []).some((a) => badVi.has(vk(a))) && !(q.sim || []).some((x) => sameWords(x, p.en));
  const len = String(p[key]).length;
  const near = (list) => shuffle(list.filter(ok), r).sort((a, b) => Math.abs(String(a[key]).length - len) - Math.abs(String(b[key]).length - len));
  const same = near(ctx.byCat.get(p.c) || []).slice(0, n * 3);
  let out = shuffle(same, r).slice(0, n);
  if (out.length < n) out = out.concat(near(shuffle(ctx.entries, r).slice(0, 80)).filter((q) => !out.includes(q)).slice(0, n - out.length));
  // never two options that read the same
  const seen = new Set([normWords(p[key]).join(" ")]);
  return out.filter((q) => { const k = normWords(q[key]).join(" "); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---------- exercises ----------
   Every exercise: { kind, e (entry id), ... }. Graded kinds carry what is right; `say` is what the
   speaker button reads once answered; `note` explains, shown with the answer. */

/** A new phrase, shown before it is asked about. Not graded. */
function learnEx(p) {
  const ex = (p.ex || []).slice().sort((a, b) => a[0].length - b[0].length)[0] || null;
  return { kind: "learn", e: p.id, en: p.en, ipa: p.ipa || "", vi: p.vi, ex, say: sayText(p) };
}

/** Vietnamese meaning → pick the English. */
function chooseEx(p, ctx, r) {
  const opts = others(p, ctx, 3, r).map((q) => plain(q.en));
  return { kind: "choose", e: p.id, prompt: p.vi, options: shuffle([plain(p.en), ...opts], r), answer: plain(p.en), say: sayText(p), note: p.vi };
}
/** Hear the English → pick the meaning. Falls back to reading it when there is nothing to say. */
function listenEx(p, ctx, r) {
  const opts = others(p, ctx, 3, r, "vi").map((q) => q.vi);
  return { kind: "listen", e: p.id, say: sayText(p), en: plain(p.en), options: shuffle([p.vi, ...opts], r), answer: p.vi, note: plain(p.en) };
}
/** The natural version against the usual mistake. */
function naturalEx(p, r) {
  const [wrong, right, why] = p.mistakes[0];
  return { kind: "natural", e: p.id, prompt: p.vi, options: shuffle([right, wrong], r), answer: right, say: right, note: why };
}

/** Put the words in order. From the headword when it is a short sentence, else a short example. */
function buildEx(p, ctx, r) {
  const fits = (s) => { const n = words(s).length; return n >= 3 && n <= 9 && !/ — /.test(s) && !hasSlots(s); };
  let en, vi;
  if (fits(p.en)) { en = p.en; vi = p.vi; }
  else {
    const ex = (p.ex || []).filter((x) => fits(x[0])).sort((a, b) => a[0].length - b[0].length)[0];
    if (!ex) return null;
    [en, vi] = ex;
  }
  const answer = words(en).map((w, i) => tileWord(w, i));
  const have = new Set(answer.map((w) => w.toLowerCase()));
  const pool = others(p, ctx, 4, r).flatMap((q) => words(plain(q.en)).map((w, i) => tileWord(w, i)))
    .filter((w) => !have.has(w.toLowerCase()) && w.length > 1);
  const extra = shuffle([...new Set(pool)], r).slice(0, answer.length > 6 ? 2 : 3);
  return { kind: "build", e: p.id, prompt: vi, answer, tiles: shuffle([...answer, ...extra], r), say: en, full: en, note: vi };
}
/** A word as a tile: no end punctuation, sentence start in lower case (but "I", "I'm" stay). */
function tileWord(w, i) {
  const t = w.replace(/^[“"(]+|[.,!?;:”")]+$/g, "");
  return i === 0 && !/^I($|')/.test(t) && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/* Fill the blank. Three kinds of blanks where the other options are real, close competitors:
   - phrasal verbs: the particle (She gave ___ smoking: up / in / out / off);
   - collocations: the verb (We need to ___ a decision: make / do / take / have);
   - sets (Họ từ, Từ dễ nhầm): the word, against the other words of the set. */
const PARTICLES = ["up", "out", "off", "on", "in", "down", "over", "away", "back", "through", "around", "into", "about", "along", "with", "after", "for"];
const COLLO = {
  make: ["make", "makes", "made", "made", "making"], do: ["do", "does", "did", "done", "doing"],
  take: ["take", "takes", "took", "taken", "taking"], have: ["have", "has", "had", "had", "having"],
  get: ["get", "gets", "got", "gotten", "getting"], keep: ["keep", "keeps", "kept", "kept", "keeping"],
  pay: ["pay", "pays", "paid", "paid", "paying"], catch: ["catch", "catches", "caught", "caught", "catching"],
  break: ["break", "breaks", "broke", "broken", "breaking"], give: ["give", "gives", "gave", "given", "giving"],
};
function blankAt(sentence, idx, len) {
  return { before: sentence.slice(0, idx), after: sentence.slice(idx + len) };
}
function pvCloze(p, ctx, r) {
  const { words: ws, verb } = pvParts(p.en);
  const particle = ws.slice(1).find((w) => PARTICLES.includes(w));
  if (!particle) return null;
  const re = pvRegex(p.en);
  for (const [en, vi] of shuffle(p.ex || [], r)) {
    const m = re.exec(en);
    if (!m) continue;
    const pm = new RegExp(`\\b${reEsc(particle)}\\b`, "i").exec(m[0].slice(1));
    if (!pm) continue;
    const at = m.index + 1 + pm.index;
    // leave out particles that make another phrasal verb of the same verb: both could be right
    const taken = new Set(ctx.pv.filter((q) => pvParts(q.en).verb === verb).map((q) => pvParts(q.en).words[1]));
    const opts = shuffle(PARTICLES.filter((x) => x !== particle && !taken.has(x)), r).slice(0, 3);
    if (opts.length < 2) return null;
    return { kind: "cloze", e: p.id, ...blankAt(en, at, particle.length), answer: particle, options: shuffle([particle, ...opts], r), vi, say: en, note: `${plain(p.en)}: ${p.vi}` };
  }
  return null;
}
function colloCloze(p, r) {
  const hw = normWords(p.en);
  const verb = Object.keys(COLLO).find((v) => COLLO[v].some((f) => hw.includes(f)));
  if (!verb) return null;
  const form = COLLO[verb].find((f) => hw.includes(f));
  const rest = hw.slice(hw.indexOf(form) + 1, hw.indexOf(form) + 3).join(" ");
  if (!rest) return null;
  for (const [en, vi] of shuffle(p.ex || [], r)) {
    const m = new RegExp(`\\b(${COLLO[verb].map(reEsc).join("|")})\\s+${rest.split(" ").map(reEsc).join("\\s+")}\\b`, "i").exec(en);
    if (!m) continue;
    const i = COLLO[verb].indexOf(m[1].toLowerCase());
    const opts = shuffle(Object.keys(COLLO).filter((v) => v !== verb), r).slice(0, 3).map((v) => COLLO[v][i]);
    return { kind: "cloze", e: p.id, ...blankAt(en, m.index, m[1].length), answer: m[1].toLowerCase(), options: shuffle([m[1].toLowerCase(), ...opts], r), vi, say: en, note: `${plain(p.en)}: ${p.vi}` };
  }
  return null;
}
function setCloze(p, r) {
  const ws = p.items.map((x) => x.w);
  for (const it of shuffle(p.items, r)) {
    if (!it.ex) continue;
    const [en, vi] = it.ex;
    const m = new RegExp(`\\b${reEsc(it.w)}\\b`, "i").exec(en);
    if (!m) continue;
    return { kind: "cloze", e: p.id, ...blankAt(en, m.index, m[0].length), answer: it.w, options: shuffle(ws, r), vi, say: en, note: it.rule || `${it.w}: ${it.vi}` };
  }
  return null;
}
/* ---------- exercises that need more than recognising ---------- */
const REG = ["", "thân mật", "trung tính", "trang trọng"];
/** Two ways to say the same thing in different registers: which is more casual / more formal?
    The other one comes from the phrase's "similar" list, and must be an entry with a register. */
function registerEx(p, ctx, r) {
  if (!p.r || hasSlots(p.en)) return null;
  const partners = (p.sim || []).map((x) => ctx.byEn.get(normWords(x).join(" ")))
    .filter((q) => q && q.id !== p.id && q.r && q.r !== p.r && !q.items && !hasSlots(q.en));
  if (!partners.length) return null;
  const q = pickOne(partners, r);
  const casual = p.r < q.r;
  return {
    kind: "register", e: p.id, prompt: p.vi, casual,
    options: shuffle([plain(p.en), plain(q.en)], r), answer: plain(p.en), say: sayText(p),
    note: `${plain(p.en)} (${REG[p.r]}) · ${plain(q.en)} (${REG[q.r]})`,
  };
}
/** A scale (Cách nói thay thế): put its words in order, mildest first. Words of equal strength
    are left out so there is one right order. */
function orderEx(p, r) {
  const lv = new Set();
  const items = p.items.filter((x) => x.lvl && !lv.has(x.lvl) && lv.add(x.lvl));
  if (items.length < 3) return null;
  const pick = items.length > 4 ? shuffle(items, r).slice(0, 4) : items;
  const answer = pick.slice().sort((a, b) => a.lvl - b.lvl).map((x) => x.w);
  let tiles = shuffle(answer, r);
  if (tiles.join("|") === answer.join("|")) tiles = answer.slice().reverse();
  return { kind: "order", e: p.id, prompt: p.vi, answer, tiles, say: answer.join(", "), full: answer.join(" → "), note: p.vi };
}
/** Hear it, type it. For phrases already seen a few times: 2–8 words, with a recording. */
function dictateEx(p) {
  const say = sayText(p), en = plain(p.en);
  const n = words(en).length;
  if (!say || p.items || hasSlots(p.en) || n < 2 || n > 8 || !sameWords(say, en)) return null;
  return { kind: "dictate", e: p.id, say, answer: en, full: en, note: p.vi };
}
/** Say it (Nói thử): the meaning is shown, the learner says the English. Not graded. */
export function speakEx(p) {
  const say = sayText(p), en = plain(p.en);
  const n = words(en).length;
  if (!say || p.items || hasSlots(p.en) || n < 2 || n > 9) return null;
  return { kind: "speak", e: p.id, prompt: p.vi, answer: en, say, full: en, extra: true, note: p.vi };
}

/** Edit distance, for forgiving typos. */
function dist(a, b) {
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
/** Typed (or heard) words against the answer: case, punctuation and small typos do not count
    (one letter in a word of 4–7, two in a longer one, a missing apostrophe anywhere).
    `exact`: no typo at all. */
export function typedMatch(given, answer) {
  const g = normWords(given), a = normWords(answer);
  if (!g.length || g.length !== a.length) return { ok: false, exact: false };
  let exact = true;
  for (let i = 0; i < a.length; i++) {
    if (g[i] === a[i]) continue;
    exact = false;
    if (g[i].replace(/'/g, "") === a[i].replace(/'/g, "")) continue; // "im" for "I'm"
    const allow = a[i].length >= 8 ? 2 : a[i].length >= 4 ? 1 : 0;
    if (dist(g[i], a[i]) > allow) return { ok: false, exact: false };
  }
  return { ok: true, exact };
}

/** A set: which of its words means this? For a scale (Cách nói thay thế): which is strongest? */
function setChoose(p, r) {
  const ladder = p.items.some((x) => x.lvl);
  if (ladder) {
    const top = p.items.reduce((a, b) => ((b.lvl || 0) > (a.lvl || 0) ? b : a));
    return { kind: "choose", e: p.id, prompt: `${p.vi} Từ nào mạnh nhất?`, options: shuffle(p.items.map((x) => x.w), r), answer: top.w, say: top.w, note: p.items.map((x) => x.w).join(" → ") };
  }
  const it = pickOne(p.items, r);
  return { kind: "choose", e: p.id, prompt: it.vi, options: shuffle(p.items.map((x) => x.w), r), answer: it.w, say: it.w, note: it.rule || `${it.w}: ${it.vi}` };
}

/** Match the pairs: English on one side, the meanings on the other. */
function matchEx(list, r) {
  const pairs = list.map((p) => ({ e: p.id, en: plain(p.items ? p.items.map((x) => x.w).slice(0, 3).join(" · ") : p.en), vi: p.items ? p.vi : p.vi }));
  return { kind: "match", es: list.map((p) => p.id), left: shuffle(pairs, r), right: shuffle(pairs, r) };
}

/** Options read differently from each other; the right one always stays. */
function tidy(ex) {
  if (ex && ex.options) {
    const seen = new Set();
    ex.options = ex.options.filter((o) => { const k = String(o).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  }
  return ex;
}

/** The two graded exercises for one phrase: [recognise, recall]. */
/** `box`: the phrase's spaced-repetition box (-1: new). From box 2 on it may be typed from sound. */
export function exercisesFor(p, ctx, r, box = -1) {
  return rawExercises(p, ctx, r, box).map(tidy);
}
function rawExercises(p, ctx, r, box) {
  if (p.items && p.items.length) {
    const rec = setChoose(p, r);
    const ladder = p.items.some((x) => x.lvl);
    const rcl = (ladder ? orderEx(p, r) : setCloze(p, r)) || setChoose(p, r);
    return [rec, rcl];
  }
  const canSay = !!sayText(p);
  const rec = canSay && r() < 0.5 ? listenEx(p, ctx, r) : chooseEx(p, ctx, r);
  let rcl = null;
  if (p.mistakes && p.mistakes.length) rcl = naturalEx(p, r);
  if (!rcl && box >= 2 && r() < 0.5) rcl = dictateEx(p);
  if (!rcl && p.c === PV_CAT) rcl = pvCloze(p, ctx, r);
  if (!rcl && colsOf(p).some((x) => x.col.id === "kethop")) rcl = colloCloze(p, r);
  if (!rcl && r() < 0.5) rcl = registerEx(p, ctx, r);
  if (!rcl) rcl = buildEx(p, ctx, r);
  if (!rcl) rcl = rec.kind === "listen" ? chooseEx(p, ctx, r) : canSay ? listenEx(p, ctx, r) : chooseEx(p, ctx, r);
  return [rec, rcl];
}

/** What the generators need from the dictionary, built once. */
export function lessonContext(entries) {
  const byCat = new Map();
  const byEn = new Map();
  for (const p of entries) {
    if (!byCat.has(p.c)) byCat.set(p.c, []);
    byCat.get(p.c).push(p);
    byEn.set(normWords(p.en).join(" "), p);
  }
  return { entries, byCat, byEn, pv: byCat.get(PV_CAT) || [] };
}

/** A lesson for these phrases. `fresh(id)`: never studied, so it is shown before it is asked;
    `box(id)`: its spaced-repetition box; `speak`: end with one phrase to say out loud. */
export function buildLesson(phrases, ctx, { seed = Date.now(), fresh = () => false, box = () => -1, speak = false } = {}) {
  const r = rng(seed);
  const per = phrases.map((p) => ({ p, ex: exercisesFor(p, ctx, r, fresh(p.id) ? -1 : box(p.id)) }));
  const out = [];
  per.forEach(({ p, ex }) => { if (fresh(p.id)) out.push(learnEx(p)); out.push(ex[0]); });
  if (phrases.length >= 3) out.push(matchEx(phrases, r));
  shuffle(per, r).forEach(({ ex }) => out.push(ex[1]));
  if (speak) { const s = shuffle(phrases, r).map(speakEx).find(Boolean); if (s) out.push(s); }
  return out;
}

/** Is this answer right? Tiles compare word by word, loosely. */
export function isRight(ex, given) {
  if (ex.kind === "build") return sameWords(given.join(" "), ex.answer.join(" "));
  if (ex.kind === "order") return given.length === ex.answer.length && given.every((w, i) => w === ex.answer[i]);
  if (ex.kind === "dictate" || ex.kind === "speak") return typedMatch(given, ex.answer).ok;
  return given === ex.answer;
}

/** The phrases of a deck. `key`: "all", "fav", a list id, "t:<topic>", "pv", "c:<collection>". */
export function deckIds(key, state, entries, byId) {
  if (key === "fav") return state.fav.filter((id) => byId.has(id));
  const list = state.lists.find((l) => l.id === key);
  if (list) return list.items.filter((id) => byId.has(id));
  if (key === "pv") return entries.filter((p) => p.c === PV_CAT).map((p) => p.id);
  if (key.startsWith("t:")) return entries.filter((p) => p.c === key.slice(2)).map((p) => p.id);
  if (key.startsWith("c:") && colById(key.slice(2))) return entries.filter((p) => colsOf(p).some((x) => x.col.id === key.slice(2))).map((p) => p.id);
  return null; // unknown: the caller falls back to everything
}

export { LEARNED_BOX };
