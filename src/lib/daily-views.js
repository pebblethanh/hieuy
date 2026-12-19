/* HTML for Câu hôm nay and Gợi ý hôm nay, used by the build (index.astro, tu-dien.astro) and by
   the browser (src/scripts/home.js) when the day, the viewed day or the picks change. */
import { esc } from "./text.js";
import { REGN, SPK, HEART, entryUrl, hwHtml } from "./views.js";
import { sayText } from "./collections.js";

export const PAST_DAYS = 6;
const PLUS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M12 9v6M9 12h6"/></svg>';
const ARR = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`;

/** "Câu hôm nay · 19/12", "Câu hôm qua · 18/12", "Câu ngày 15/12" for `back` days before `d`. */
export function dayLabel(d, back) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const dm = `${x.getDate()}/${x.getMonth() + 1}`;
  return back === 0 ? ["Câu hôm nay", ` · ${dm}`] : back === 1 ? ["Câu hôm qua", ` · ${dm}`] : ["Câu ngày", ` ${dm}`];
}

/**
 * The inside of the Câu hôm nay card (#today): the day with ‹ › to go back, the phrase, how it
 * sounds, what it means, one example and the buttons. The card keeps one height whatever the
 * phrase (CSS clamps the long ones), so stepping through days doesn't move the page.
 */
export function todayCard(p, { d = new Date(), back = 0 } = {}) {
  const [label, date] = dayLabel(d, back);
  // The shortest example, so the card can keep one height.
  const e = (p.ex || []).slice().sort((a, b) => a[0].length + a[1].length - b[0].length - b[1].length)[0];
  const say = sayText(p) || p.en;
  return `<div class="td-top"><p class="eyebrow"><span data-td-label>${label}</span><span data-today-date>${date}</span></p>` +
    `<div class="td-nav"><button type="button" class="td-arr" data-td-day="1" aria-label="Câu ngày trước"${back >= PAST_DAYS ? " disabled" : ""}>${ARR(-1)}</button>` +
    `<button type="button" class="td-arr" data-td-day="-1" aria-label="Câu ngày sau"${back <= 0 ? " disabled" : ""}>${ARR(1)}</button></div></div>` +
    `<a class="hw${p.en.length > 20 ? " td-long" : ""}" href="${entryUrl(p)}" data-hw="${esc(p.id)}" data-hwid="${esc(p.id)}" lang="en">${hwHtml(p)}</a>` +
    `<p class="td-meta">${p.ipa ? `<span class="td-ipa" lang="en">${esc(p.ipa)}</span>` : ""}${REGN[p.r] ? `<span class="td-reg">${REGN[p.r]}</span>` : ""}</p>` +
    `<p class="mean">${esc(p.vi)}</p>` +
    (e ? `<blockquote><span lang="en">${esc(e[0])}</span><span lang="vi">${esc(e[1])}</span></blockquote>` : "") +
    `<div class="today-acts">` +
    `<button type="button" class="play" data-say="${esc(say)}">${SPK}Nghe</button>` +
    `<button type="button" class="play sm" data-say="${esc(say)}" data-slow aria-label="Nghe chậm" title="Nghe chậm"><span class="td-slow" aria-hidden="true">0.7×</span></button>` +
    `<button type="button" class="play" data-today-fav aria-pressed="false">${HEART}<span>Lưu</span></button>` +
    `<button type="button" class="play" data-today-rev aria-pressed="false">${PLUS}<span>Ôn tập</span></button>` +
    `</div>`;
}

/** One suggestion: why it's here, the phrase and its meaning, and Nghe / Lưu right on the row. */
export function pickRow({ p, why, kind }) {
  const say = sayText(p);
  return `<li class="pick" data-kind="${kind}"><a class="pick-a" href="${entryUrl(p)}" data-hw="${esc(p.id)}">` +
    `<span class="pick-why">${esc(why)}</span><span class="hw" data-hwid="${esc(p.id)}" lang="en">${hwHtml(p)}</span><span class="mn">${esc(p.vi)}</span></a>` +
    `<span class="pick-acts">${say ? `<button type="button" class="play sm" data-say="${esc(say)}" aria-label="Nghe: ${esc(say)}">${SPK}</button>` : ""}` +
    `<button type="button" class="play sm" data-pick-fav="${esc(p.id)}" aria-pressed="false" aria-label="Lưu: ${esc(p.en)}">${HEART}</button></span></li>`;
}

/** The first slot when reviews are waiting. */
export function dueRow(n) {
  return `<li class="pick pick-due"><a class="pick-a" href="/on-tap"><span class="pick-why">Ôn tập</span>` +
    `<span class="hw">${n} câu đến hạn ôn hôm nay</span><span class="mn">Vài phút thôi, để những câu đã học không trôi mất.</span></a>` +
    `<a class="btn sm pri" href="/on-tap">Ôn ngay</a></li>`;
}

export function picksHtml(list, due = 0) {
  return `<ol class="picks">${due ? dueRow(due) : ""}${list.slice(0, due ? 4 : 5).map(pickRow).join("")}</ol>`;
}
