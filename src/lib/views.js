/* HTML pieces used both at build time (Astro pages, via set:html) and in the browser
   (search results, notebook, review), so both always look the same. */
import { esc } from "./text.js";

export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];
export const entryUrl = (p) => `/e/${p.slug}`;

export const SPK = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z"/><path d="M16.5 9Q18.5 12 16.5 15M19 6.5Q23 12 19 17.5"/></svg>';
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

export function tags(p) {
  return `<span class="pill">${p.t === "w" ? "Từ" : "Cụm từ"}</span><span class="pill">${REGN[p.r]}</span>${p.adv ? '<span class="pill adv">Nâng cao</span>' : ""}`;
}

/** One dictionary row. The saved dot is filled in by the browser (it depends on the notebook). */
export function row(p, saved = false) {
  return `<a class="er" href="${entryUrl(p)}" data-hw="${esc(p.id)}" data-reveal><span class="hw" data-hwid="${esc(p.id)}">${esc(p.en)}</span><span class="mn">${esc(p.vi)}</span><span class="tg">${saved ? '<span class="saved-dot" title="Đã lưu"></span>' : ""}<span class="pill">${p.t === "w" ? "Từ" : "Cụm"}</span></span></a>`;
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
