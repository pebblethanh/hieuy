/* HTML pieces used both at build time (Astro pages, via set:html) and in the browser
   (search results, notebook, review), so both always look the same. */
import { esc, markWords, norm } from "./text.js";
import { PV_CAT } from "./phrasal.js";
import { colById, slotHtml, sayText } from "./collections.js";

export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];
export const entryUrl = (p) => `/e/${p.slug}`;

export const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z"/><path class="w1" d="M16.5 9Q18.5 12 16.5 15"/><path class="w2" d="M19 6.5Q23 12 19 17.5"/></svg>';
export const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';

/** Hỏi, the hook-shaped mascot (the Vietnamese dấu hỏi). Decorative unless `label` is given. */
export function hoi(mood, label) {
  const G = "#17473A", Y = "#E7B832", K = "#17201C";
  const eyes = mood === "think"
    ? `<circle cx="57" cy="24" r="6" fill="#fff"/><circle cx="78" cy="24" r="6" fill="#fff"/><circle cx="59" cy="21.5" r="2.8" fill="${K}"/><circle cx="80" cy="21.5" r="2.8" fill="${K}"/>`
    : mood === "happy"
      ? '<path d="M52 25q5-6 10 0M73 25q5-6 10 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'
      : `<circle cx="57" cy="24" r="6" fill="#fff"/><circle cx="78" cy="24" r="6" fill="#fff"/><circle cx="58" cy="25" r="2.8" fill="${K}"/><circle cx="79" cy="25" r="2.8" fill="${K}"/>`;
  const mouth = mood === "think"
    ? '<path d="M64 33h7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'
    : '<path d="M62 31q5.5 5 11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>';
  const arm = mood === "wave"
    ? `<path d="M74 92q14-6 20-22" fill="none" stroke="${G}" class="hs" stroke-width="7" stroke-linecap="round"/><path d="M96 62l4-6M100 70l7-2" class="hk" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`
    : mood === "think"
      ? `<path d="M48 96q-12-4-12-18" fill="none" stroke="${G}" class="hs" stroke-width="7" stroke-linecap="round"/><text x="96" y="18" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="22" fill="${Y}">?</text>`
      : "";
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  return `<svg viewBox="0 0 130 140" ${a11y}><ellipse cx="62" cy="132" rx="30" ry="4" fill="${K}" opacity=".12"/><path d="M34 52C34 28 52 16 67 16c18 0 30 13 30 29 0 18-15 24-27 30-6 3-8 8-8 16v10" fill="none" stroke="${G}" class="hs" stroke-width="30" stroke-linecap="round"/>${arm}<path d="M45 88q17 9 34 0v8q-17 9-34 0z" fill="${Y}"/><path d="M71 96l9 16-10-2z" fill="${Y}"/><ellipse cx="53" cy="127" rx="11" ry="5" fill="${G}" class="hf"/><ellipse cx="72" cy="127" rx="11" ry="5" fill="${G}" class="hf"/>${eyes}${mouth}<circle cx="49" cy="33" r="3.4" fill="${Y}" opacity=".8"/><circle cx="87" cy="33" r="3.4" fill="${Y}" opacity=".8"/></svg>`;
}

/** The headword as HTML: escaped, with a pattern's [slots] marked. */
export const hwHtml = (p) => slotHtml(p.en);

/** What kind of entry: "Từ", "Cụm từ", "Cụm động từ" or a collection's label (`short` for list rows). */
export function kindLabel(p, short = false) {
  if (p.c === PV_CAT) return short ? "Cụm ĐT" : "Cụm động từ";
  const col = colById(p.c);
  if (col) return col.label;
  return p.t === "w" ? "Từ" : short ? "Cụm" : "Cụm từ";
}

export function tags(p) {
  return `<span class="pill">${kindLabel(p)}</span><span class="pill">${REGN[p.r]}</span>${p.adv ? '<span class="pill adv">Nâng cao</span>' : ""}`;
}

/** One dictionary row. The saved dot is filled in by the browser (it depends on the notebook).
    `pill` replaces the kind label; "" shows none (a collection page needn't repeat its own name). */
export function row(p, saved = false, pill = kindLabel(p, true)) {
  return `<a class="er" href="${entryUrl(p)}" data-hw="${esc(p.id)}" data-reveal><span class="hw" data-hwid="${esc(p.id)}" lang="en">${hwHtml(p)}</span><span class="mn">${esc(p.vi)}</span><span class="tg">${saved ? '<span class="saved-dot" title="Đã lưu"></span>' : ""}${pill ? `<span class="pill">${esc(pill)}</span>` : ""}</span></a>`;
}

/* ---------- search results ---------- */
/** Which results tab an entry goes under: a topic phrase, a phrasal verb or a collection entry. */
export const KINDS = [["all", "Tất cả"], ["cau", "Câu nói"], ["pv", "Cụm động từ"], ["bst", "Bộ sưu tập"]];
export const kindOf = (p) => (p.c === PV_CAT ? "pv" : colById(p.c) ? "bst" : "cau");

/** The other way of saying it that the search found, when the meaning itself doesn't show it. */
function altHit(p, words) {
  const ws = (words || []).filter((w) => w.length > 1);
  if (!ws.length || !p.alts) return null;
  const has = (s) => ws.every((w) => (" " + norm(s)).includes(" " + w));
  if (has(p.vi) || has(p.en)) return null;
  return p.alts.find(has) || null;
}

/** A result row: like row(), with the search's words marked and the matching alternative shown. */
export function hitRow(p, words) {
  const alt = altHit(p, words);
  return `<a class="er" href="${entryUrl(p)}" data-hw="${esc(p.id)}" data-reveal><span class="hw" data-hwid="${esc(p.id)}" lang="en">${markWords(hwHtml(p), words)}</span><span class="mn">${markWords(esc(p.vi), words)}${alt ? ` <span class="mn-alt">· cũng nói “${markWords(esc(alt), words)}”</span>` : ""}</span><span class="tg">${`<span class="pill">${esc(kindLabel(p, true))}</span>`}</span></a>`;
}

/** The best match, large: meaning, the other ways to say it, an example, and Nghe / Lưu. */
export function bestCard(p, words) {
  const say = sayText(p), ex = (p.ex || [])[0], alts = (p.alts || []).slice(0, 4);
  return `<article class="best" aria-label="Khớp nhất">
<p class="eyebrow">Khớp nhất · ${esc(kindLabel(p))}</p>
<a class="best-hw" href="${entryUrl(p)}" data-hw="${esc(p.id)}"><span data-hwid="${esc(p.id)}" lang="en">${markWords(hwHtml(p), words)}</span></a>
${p.ipa ? `<p class="best-ipa" lang="en">${esc(p.ipa)}</p>` : ""}
<p class="best-vi">${markWords(esc(p.vi), words)}</p>
${alts.length ? `<p class="best-alt">Cũng nói: ${alts.map((a) => markWords(esc(a), words)).join(" · ")}</p>` : ""}
${ex ? `<blockquote><span lang="en">${esc(ex[0])}</span><span class="vi">${esc(ex[1])}</span></blockquote>` : ""}
<div class="best-acts">${say ? `<button type="button" class="play" data-say="${esc(say)}">${SPK}Nghe</button>` : ""}<button type="button" class="play" data-best-fav="${esc(p.id)}" aria-pressed="false">${HEART}<span>Lưu</span></button><a class="best-go" href="${entryUrl(p)}" data-hw="${esc(p.id)}">Xem chi tiết →</a></div>
</article>`;
}

/* ---------- pagination ----------
   Pages are balanced: 16 items make two pages of 8, not 12 + 4. At most `per` items a page. */
export const PER_PAGE = 12;
export function paginate(n, page = 1, per = PER_PAGE) {
  const pages = Math.max(1, Math.ceil(n / per));
  const size = Math.ceil(n / pages) || per;
  const cur = Math.min(Math.max(1, Math.floor(Number(page)) || 1), pages);
  return { pages, cur, start: (cur - 1) * size, end: Math.min(n, cur * size) };
}
/** Page numbers to show: all of them when few, otherwise 1 … around current … last. */
export function pageNums(cur, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, cur - 1, cur, cur + 1].filter((x) => x >= 1 && x <= pages));
  const out = [];
  [...set].sort((a, b) => a - b).forEach((x, i, a) => { if (i && x - a[i - 1] > 1) out.push(0); out.push(x); });
  return out;
}
/** A pager. `href(n)` gives each page's link; without it, buttons carry data-pg="n" for a script. */
export function pager(cur, pages, href) {
  if (pages <= 1) return "";
  const item = (n, label, aria, cls = "") => {
    if (n < 1 || n > pages) return `<span class="pg-a pg-off ${cls}" aria-hidden="true">${label}</span>`;
    const cur_ = n === cur && !cls ? ' aria-current="page"' : "";
    return href
      ? `<a class="pg-a ${cls}" href="${esc(href(n))}"${cur_} aria-label="${aria}">${label}</a>`
      : `<button type="button" class="pg-a ${cls}" data-pg="${n}"${cur_} aria-label="${aria}">${label}</button>`;
  };
  const nums = pageNums(cur, pages).map((n) => (n ? item(n, String(n), `Trang ${n}`) : '<span class="pg-gap" aria-hidden="true">…</span>')).join("");
  return `<nav class="pg" aria-label="Phân trang">${item(cur - 1, "‹", "Trang trước", "pg-prev")}${nums}${item(cur + 1, "›", "Trang sau", "pg-next")}<span class="pg-of">Trang ${cur}/${pages}</span></nav>`;
}

export function empty(msgHtml, mood = "think") {
  return `<div class="empty">${hoi(mood)}<p>${msgHtml}</p></div>`;
}

/** Index of today's phrase: changes at local midnight, same for everyone on a given day. */
export function todayIdx(n, d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % n;
}
export function suggestions(list, d = new Date()) {
  const t = todayIdx(list.length, d), out = [];
  for (let k = 1; out.length < Math.min(5, list.length); k++) out.push(list[(t + k * 7) % list.length]);
  return out;
}

/** schema.org BreadcrumbList for search results: items are [name, path] from the home page down. */
export function breadcrumbLd(site, items) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: site + path })),
  };
}
