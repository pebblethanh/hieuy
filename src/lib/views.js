/* HTML pieces used both at build time (Astro pages, via set:html) and in the browser
   (search results, notebook, review), so both always look the same. */
import { esc, num } from "./text.js";

export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];
export const entryUrl = (p) => `/e/${p.slug}`;

export const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z"/><path d="M16.5 9Q18.5 12 16.5 15M19 6.5Q23 12 19 17.5"/></svg>';
export const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';

const ic = (d, w = 20) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  search: ic('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  topics: ic('<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
  book: ic('<path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z"/>'),
  cards: ic('<rect x="3.5" y="7.5" width="13" height="13" rx="2"/><path d="M8 3.5h10.5a2 2 0 0 1 2 2V16"/>'),
  plus: ic('<path d="M12 5v14M5 12h14"/>', 18),
  back: ic('<path d="M15 5l-7 7 7 7"/>'),
  help: ic('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6M12 17.2v.1"/>', 18),
};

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

export function tags(p) {
  return `<span class="pill">${p.t === "w" ? "Từ" : "Cụm từ"}</span><span class="pill">${REGN[p.r]}</span>${p.adv ? '<span class="pill adv">Nâng cao</span>' : ""}`;
}

/** Breadcrumbs for the top bar: [{ label, href? }]; the last one is the current page. */
export function crumbs(list) {
  return list.map((c, i) => i === list.length - 1
    ? `<span class="cur" aria-current="page">${esc(c.label)}</span>`
    : `<a href="${esc(c.href)}">${esc(c.label)}</a><span class="sep" aria-hidden="true">/</span>`).join("");
}

/** The phrase panel: same markup at build time (entry pages) and in the browser (list → detail). */
export function detail(p, { prev, next, h = "h1" } = {}) {
  const sub = h === "h1" ? "h2" : "h3";
  const exs = p.ex.map((e, i) => `<li><span class="n">${num(i)}</span><div><p class="e" lang="en">${esc(e[0])}</p><p class="v">${esc(e[1])}</p></div><button type="button" class="play sm" data-say="${esc(e[0])}" aria-label="Nghe câu ví dụ ${i + 1}">${SPK}</button></li>`).join("");
  const sim = p.sim && p.sim.length
    ? `<${sub} class="lab">Cách nói tương tự</${sub}><div class="chips">${p.sim.map((s) => `<button type="button" class="chip" data-say="${esc(s)}" lang="en">${SPK}${esc(s)}</button>`).join("")}</div>`
    : "";
  const pg = (x, dir) => x ? `<a href="${entryUrl(x)}" data-hw="${esc(x.id)}" data-dir="${dir}"><span>${dir === "prev" ? "<kbd>←</kbd> Trước" : "Tiếp <kbd>→</kbd>"}</span><b lang="en">${esc(x.en)}</b></a>` : "<span></span>";
  return `<article class="entry" data-id="${esc(p.id)}">
  <div class="entry-h"><div class="tags">${tags(p)}</div>
    <div class="entry-acts">
      <button type="button" class="act" data-fav="${esc(p.id)}" aria-pressed="false">${HEART}<span>Lưu</span></button>
      <button type="button" class="act" data-sheet aria-expanded="false" aria-controls="sheet">${ICON.plus}<span>Danh sách</span></button>
      <div class="sheet" id="sheet" hidden></div>
    </div></div>
  <${h} class="hw" lang="en">${esc(p.en)}</${h}>
  <div class="ipa-row">${p.ipa ? `<span class="ipa" lang="en-fonipa">${esc(p.ipa)}</span>` : ""}<button type="button" class="play" data-say="${esc(p.en)}">${SPK}Nghe</button></div>
  <p class="meaning">${esc(p.vi)}</p>
  <div class="note"><span class="seal">Dùng khi</span><span>${esc(p.use)}</span></div>
  <${sub} class="lab">Ví dụ</${sub}>
  <ol class="exs">${exs}</ol>
  ${sim}
  <nav class="pager" aria-label="Mục trước và sau trong chủ đề">${pg(prev, "prev")}${pg(next, "next")}</nav>
</article>`;
}

/** One dictionary row. The saved dot is filled in by the browser (it depends on the notebook). */
export function row(p, { q = "", cur = false } = {}) {
  const href = entryUrl(p) + (q ? `?q=${encodeURIComponent(q)}` : "");
  return `<a class="er" href="${esc(href)}" data-hw="${esc(p.id)}"${cur ? ' aria-current="true"' : ""}><span class="hw" data-hwid="${esc(p.id)}">${esc(p.en)}</span><span class="mn">${esc(p.vi)}</span><span class="tg"><span class="pill">${p.t === "w" ? "Từ" : "Cụm"}</span></span></a>`;
}

export function empty(msgHtml, mood = "think") {
  return `<div class="empty">${hoi(mood)}<p>${msgHtml}</p></div>`;
}

/** Index of today's phrase: changes at local midnight, same for everyone on a given day. */
export function todayIdx(n, d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % n;
}
export function suggestions(list, d = new Date(), n = 8) {
  const t = todayIdx(list.length, d), out = [];
  for (let k = 1; out.length < Math.min(n, list.length - 1); k++) out.push(list[(t + k * 7) % list.length]);
  return out;
}
