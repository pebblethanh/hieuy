/* HTML for Câu hôm nay and Gợi ý hôm nay, used by the build (index.astro, tu-dien.astro) and by
   the browser (src/scripts/home.js) when the day, the viewed day or the picks change. */
import { esc } from "./text.js";
import { REGN, SPK, HEART, entryUrl, hwHtml } from "./views.js";
import { sayText } from "./collections.js";

export const PAST_DAYS = 6;
const PLUS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M12 9v6M9 12h6"/></svg>';
const COPY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>';
const ARR = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`;

/** "Câu hôm nay · 19/12", "Câu hôm qua · 18/12", "Câu ngày 15/12" for `back` days before `d`. */
export function dayLabel(d, back) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
  const dm = `${x.getDate()}/${x.getMonth() + 1}`;
  return back === 0 ? ["Câu hôm nay", ` · ${dm}`] : back === 1 ? ["Câu hôm qua", ` · ${dm}`] : ["Câu ngày", ` ${dm}`];
}

/**
 * The inside of the Câu hôm nay card (#today). `back`: how many days before today it shows;
 * `ex`: which example is showing. The answer part (.td-ans) is hidden while the page asks you to
 * guess (root class td-quiz, card not .open); without JavaScript everything shows.
 */
export function todayCard(p, { d = new Date(), back = 0, ex = 0 } = {}) {
  const [label, date] = dayLabel(d, back);
  const exs = p.ex || [], k = Math.min(ex, Math.max(exs.length - 1, 0)), e = exs[k];
  const alts = (p.alts || []).filter((a) => a.toLowerCase() !== p.vi.toLowerCase().replace(/[.!?]+$/, "")).slice(0, 3);
  const say = sayText(p) || p.en;
  return `<div class="td-top"><p class="eyebrow"><span data-td-label>${label}</span><span data-today-date>${date}</span></p>` +
    `<div class="td-nav"><button type="button" class="td-arr" data-td-day="1" aria-label="Câu ngày trước"${back >= PAST_DAYS ? " disabled" : ""}>${ARR(-1)}</button>` +
    `<button type="button" class="td-arr" data-td-day="-1" aria-label="Câu ngày sau"${back <= 0 ? " disabled" : ""}>${ARR(1)}</button></div></div>` +
    `<p class="td-vi">${esc(p.vi)}</p>` +
    `<div class="td-ask"><p>Bạn sẽ nói câu này thế nào bằng tiếng Anh? Nghĩ một chút rồi mở ra xem.</p>` +
    `<div class="td-ask-acts"><button type="button" class="btn sm pri" data-td-reveal>Xem cách nói</button><button type="button" class="td-link" data-td-mode="show">Luôn hiện sẵn</button></div></div>` +
    `<div class="td-ans">` +
    `<a class="hw" href="${entryUrl(p)}" data-hw="${esc(p.id)}" data-hwid="${esc(p.id)}" lang="en">${hwHtml(p)}</a>` +
    `<p class="td-meta">${p.ipa ? `<span class="td-ipa" lang="en">${esc(p.ipa)}</span>` : ""}${REGN[p.r] ? `<span class="td-reg">${REGN[p.r]}</span>` : ""}</p>` +
    (p.use ? `<p class="td-use"><b>Dùng khi:</b> ${esc(p.use)}</p>` : "") +
    (alts.length ? `<p class="td-alts"><b>Cũng nói:</b> ${alts.map(esc).join(" · ")}</p>` : "") +
    (e ? `<div class="td-ex"><blockquote lang="en">${esc(e[0])}<span lang="vi">${esc(e[1])}</span></blockquote>` +
      (exs.length > 1 ? `<div class="td-exnav"><button type="button" class="td-arr" data-td-ex="-1" aria-label="Ví dụ trước">${ARR(-1)}</button><span aria-live="polite">${k + 1}/${exs.length}</span><button type="button" class="td-arr" data-td-ex="1" aria-label="Ví dụ sau">${ARR(1)}</button></div>` : "") +
      `</div>` : "") +
    `<div class="today-acts">` +
    `<button type="button" class="play" data-say="${esc(say)}">${SPK}Nghe</button>` +
    `<button type="button" class="play sm" data-say="${esc(say)}" data-slow aria-label="Nghe chậm" title="Nghe chậm"><span class="td-slow" aria-hidden="true">0.7×</span></button>` +
    `<button type="button" class="play" data-today-fav aria-pressed="false">${HEART}<span>Lưu</span></button>` +
    `<button type="button" class="play" data-today-rev aria-pressed="false">${PLUS}<span>Ôn tập</span></button>` +
    `<button type="button" class="play sm" data-today-copy aria-label="Chép câu" title="Chép câu">${COPY}</button>` +
    `</div>` +
    `<button type="button" class="td-link td-mode" data-td-mode="quiz">Đoán trước khi xem đáp án</button>` +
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
