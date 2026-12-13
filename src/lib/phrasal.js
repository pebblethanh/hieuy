/* Phrasal verbs ("Cụm động từ"): entries of one topic, shown grouped by their verb.
   An entry's English is the bare phrasal verb, with "someone"/"something" where the object goes:
     pick someone up     object between verb and particle → it can split (tách được)
     look after someone  object after the particle       → it can't split (không tách)
     get up              no object                        → no object needed
   Pure functions, used at build time and in tests. */
import { esc } from "./text.js";

export const PV_CAT = "dongtu";
const OBJ = new Set(["someone", "something"]);

/** "pick someone up" → { verb: "pick", words: ["pick","someone","up"], split: "sep" } */
export function pvParts(en) {
  const words = String(en).trim().toLowerCase().split(/\s+/);
  const objAt = words.findIndex((w, i) => i > 0 && OBJ.has(w));
  let split = "";
  if (objAt > 0) split = objAt < words.length - 1 && words.slice(objAt + 1).some((w) => !OBJ.has(w)) ? "sep" : "insep";
  else if (words.length === 2) split = "intr";
  return { verb: words[0], words, split };
}

export const SPLIT_NOTE = {
  sep: { label: "Tách được", text: "Tân ngữ đứng giữa hoặc sau đều được. Riêng đại từ (it, them, me…) phải đứng giữa." },
  insep: { label: "Không tách", text: "Tân ngữ luôn đứng sau cả cụm, kể cả khi là đại từ." },
  intr: { label: "Không cần tân ngữ", text: "Dùng một mình, không có tân ngữ theo sau." },
};
/** Right and wrong word order with a pronoun object: ["pick it up", "pick up it"]. Null when not applicable. */
export function splitExample(en) {
  const { words, split } = pvParts(en);
  if (words.filter((w) => OBJ.has(w)).length > 1) return null; // run something by someone
  if (split === "sep") {
    const i = words.findIndex((w, j) => j > 0 && OBJ.has(w));
    const pro = words[i] === "someone" ? "her" : "it";
    const rest = words.slice(i + 1).filter((w) => !OBJ.has(w));
    return [[words[0], pro, ...rest].join(" "), [words[0], ...rest, pro].join(" ")];
  }
  if (split === "insep") {
    const i = words.findIndex((w, j) => j > 0 && OBJ.has(w));
    const pro = words[i] === "someone" ? "her" : "it";
    return [[...words.slice(0, i), pro].join(" "), [words[0], pro, ...words.slice(1, i)].join(" ")];
  }
  return null;
}

/** Short meaning for lists: the first sense of the Vietnamese, without the final period. */
export const shortMeaning = (vi) => String(vi).split(/;\s*/)[0].replace(/[.!…]+$/, "");

/* ---------- verb forms, to find a phrasal verb inside other sentences ---------- */
const IRREG = {
  be: ["am", "is", "are", "was", "were", "been", "being"], blow: ["blew", "blown"], break: ["broke", "broken"],
  bring: ["brought"], burn: ["burned", "burnt"], catch: ["caught"], come: ["came"], cut: [], deal: ["dealt"], do: ["did", "done", "does"],
  drive: ["drove", "driven"], eat: ["ate", "eaten"], fall: ["fell", "fallen"], find: ["found"], fit: [],
  get: ["got", "gotten"], give: ["gave", "given"], go: ["went", "gone", "goes"], grow: ["grew", "grown"],
  hang: ["hung"], hit: [], hold: ["held"], keep: ["kept"], lay: ["laid"], leave: ["left"], let: [], make: ["made"],
  pay: ["paid"], put: [], run: ["ran"], sell: ["sold"], set: [], show: ["showed", "shown"], shut: [], sit: ["sat"],
  sleep: ["slept"], speak: ["spoke", "spoken"], split: ["splitting"], stand: ["stood"], stick: ["stuck"], take: ["took", "taken"],
  tell: ["told"], think: ["thought"], throw: ["threw", "thrown"], wake: ["woke", "woken"], wear: ["wore", "worn"], wind: ["wound"], write: ["wrote", "written"],
};
/** All forms of a verb: base, -s, past, past participle, -ing. */
export function verbForms(v) {
  const out = new Set([v, ...(IRREG[v] || [])]);
  const cvc = /[^aeiou][aeiou][bdgklmnprt]$/.test(v) && !/^(open|visit|happen|offer|enter|follow|show)$/.test(v) && v.length <= 4;
  const stem = cvc ? v + v.slice(-1) : v;
  out.add(/(s|sh|ch|x|z|o)$/.test(v) ? v + "es" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ies" : v + "s");
  out.add(/ie$/.test(v) ? v.slice(0, -2) + "ying" : /[^e]e$/.test(v) ? v.slice(0, -1) + "ing" : stem + "ing");
  if (!IRREG[v]) out.add(/e$/.test(v) ? v + "d" : /[^aeiou]y$/.test(v) ? v.slice(0, -1) + "ied" : stem + "ed");
  return [...out];
}
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A regex that finds the phrasal verb in a sentence: any form of the verb, then its particles,
    with up to three words in between where the object can sit (pick the kids up). A phrasal verb
    listed without an object may still take a pronoun in between (cheer you up, help me out). */
export function pvRegex(en) {
  const { words, split } = pvParts(en);
  const gap = "(?:\\s+[\\w'’-]+){0,3}?";
  const tail = [];
  if (split === "intr") tail.push("(?:\\s+(?:me|you|him|her|it|us|them))?");
  words.slice(1).forEach((w, i, a) => {
    if (!OBJ.has(w)) tail.push("\\s+" + reEsc(w));
    else if (a.slice(i + 1).some((x) => !OBJ.has(x))) tail.push(gap);
  });
  return new RegExp(`\\b(?:${verbForms(words[0]).map(reEsc).join("|")})${tail.join("")}\\b`, "i");
}
/** The phrase as people say it, without object placeholders: "pick someone up" → "pick up". */
export const pvBare = (en) => pvParts(en).words.filter((w) => !OBJ.has(w)).join(" ");

/** Sentences elsewhere in the dictionary that use this phrasal verb (any sense), with the match in <b>.
    `pool` is the entries to search; returns [{ entry, html }] with at most `max` items. */
export function seenIn(en, pool, max = 4) {
  const re = pvRegex(en);
  const out = [];
  for (const p of pool) {
    for (const s of [p.en, ...p.ex.map((e) => e[0])]) {
      const m = re.exec(s);
      if (!m) continue;
      out.push({ entry: p, text: s, html: esc(s.slice(0, m.index)) + "<b>" + esc(m[0]) + "</b>" + esc(s.slice(m.index + m[0].length)) });
      break; // one sentence per entry
    }
    if (out.length >= max) break;
  }
  return out;
}

/** Phrasal verbs grouped by verb, verbs A–Z, each group in dictionary order. */
export function pvGroups(list) {
  const by = new Map();
  for (const p of list) {
    const v = pvParts(p.en).verb;
    if (!by.has(v)) by.set(v, []);
    by.get(v).push(p);
  }
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([verb, items]) => ({ verb, items }));
}

/** The headword as HTML, with the object placeholders set off: pick <i>someone</i> up. */
export const pvHtml = (en) => String(en).split(/(\s+)/).map((w) => (OBJ.has(w.toLowerCase()) ? `<i class="obj">${esc(w)}</i>` : esc(w))).join("");
