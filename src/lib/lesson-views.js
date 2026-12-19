/* Ôn tập: the HTML of the start screen, each exercise, the answer bar and the end screen.
   The exercises themselves come from src/lib/lesson.js; src/scripts/review.js runs them. */
import { esc } from "./text.js";
import { SPK, hoi, entryUrl, hwHtml } from "./views.js";
import { COLLECTIONS } from "./collections.js";

const TURTLE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15c0-4 3.6-7 8-7s8 3 8 7z"/><path d="M20 13h1.5a1.5 1.5 0 0 0 0-3H20M7 15l-1 3M17 15l1 3"/></svg>';
const X = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const LABEL = {
  learn: "Câu mới",
  choose: "Chọn câu tiếng Anh đúng",
  listen: "Nghe rồi chọn nghĩa",
  natural: "Câu nào tự nhiên hơn?",
  cloze: "Điền vào chỗ trống",
  build: "Xếp thành câu tiếng Anh",
  match: "Ghép cặp",
};
export const KIND_NAME = { choose: "Chọn câu", listen: "Nghe", natural: "Câu tự nhiên", cloze: "Điền chỗ trống", build: "Xếp câu", match: "Ghép cặp" };

/* ---------- start screen ---------- */

/** Deck chips (everything, favourites, lists) and a menu for topics and collections. */
export function deckHtml(src, lists, topics) {
  const chips = [["all", "Tất cả"], ["fav", "Yêu thích"]].concat(lists.map((l) => [l.id, l.name]));
  const inMenu = !chips.some(([k]) => k === src);
  const opt = (k, name) => `<option value="${esc(k)}"${k === src ? " selected" : ""}>${esc(name)}</option>`;
  return `<div class="rv-decks"><div class="rv-chips" role="group" aria-label="Học phần nào">` +
    chips.map(([k, label]) => `<button type="button" class="bk-chip" data-ds="${esc(k)}" aria-pressed="${src === k}">${esc(label)}</button>`).join("") +
    `</div><label class="rv-pick${inMenu ? " on" : ""}"><span class="sr-only">Chủ đề hoặc bộ sưu tập</span><select data-dsel>
      <option value=""${inMenu ? "" : " selected"} disabled>Theo chủ đề, bộ sưu tập…</option>
      <optgroup label="Chủ đề">${topics.map((t) => opt(`t:${t.id}`, t.name)).join("")}</optgroup>
      <optgroup label="Cụm động từ">${opt("pv", "Cụm động từ")}</optgroup>
      <optgroup label="Bộ sưu tập">${COLLECTIONS.map((c) => opt(`c:${c.id}`, c.name)).join("")}</optgroup>
    </select></label></div>`;
}

/** The next lesson, or what to do when nothing is waiting. */
export function hubHtml({ st, next, dueN, newN, practice }) {
  const stats = `<p class="rv-stats"><span><b>${st.due}</b> đến hạn</span><span><b>${st.unseen}</b> chưa học</span><span><b>${st.learned}</b>/${st.total} đã thuộc</span></p>`;
  if (!st.total) return stats + `<div class="rv-hub empty-hub">${hoi("think")}<div><h2>Phần này chưa có câu nào</h2><p>Chọn “Tất cả”, một chủ đề, hoặc lưu vài câu vào sổ tay trước.</p></div></div>`;
  if (!next) {
    return stats + `<div class="rv-hub">${hoi("happy")}<div class="rv-hub-t"><p class="eyebrow">Hôm nay</p><h2>Xong hết phần đến hạn rồi</h2>
      <p>Những câu đã học sẽ tự quay lại đúng lúc sắp quên.${st.unseen ? "" : " Phần này bạn đã học hết câu mới."}</p>
      <div class="rv-acts">${practice ? '<button type="button" class="btn pri" data-start="practice">Luyện thêm câu đã học</button>' : ""}
      ${st.unseen ? '<button type="button" class="btn" data-start="extra">Học thêm câu mới</button>' : ""}</div></div></div>`;
  }
  const parts = [dueN ? `${dueN} câu cần ôn` : "", newN ? `${newN} câu mới` : ""].filter(Boolean).join(", ");
  return stats + `<div class="rv-hub">${hoi("happy")}<div class="rv-hub-t"><p class="eyebrow">Bài học tiếp theo</p>
    <h2>${next} câu · khoảng ${Math.max(2, Math.round(next * 0.7))} phút</h2>
    <p>${parts}. Mỗi câu được hỏi theo hai cách: nhận ra, rồi tự nhớ lại.</p>
    <ul class="rv-kinds" aria-label="Các dạng bài">${["choose", "listen", "cloze", "build", "match", "natural"].map((k) => `<li>${KIND_NAME[k]}</li>`).join("")}</ul>
    <div class="rv-acts"><button type="button" class="btn pri rv-go" data-start="lesson">Bắt đầu bài học</button>
    ${practice ? '<button type="button" class="btn" data-start="practice">Luyện câu đã học</button>' : ""}</div></div></div>`;
}

/* ---------- the lesson ---------- */

export function lessonFrame(pos, total, body, foot) {
  const pct = Math.round((pos / Math.max(1, total)) * 100);
  return `<div class="ls">
    <div class="ls-top"><button type="button" class="ls-x" data-quit aria-label="Thoát bài học">${X}</button>
      <div class="ls-bar" role="progressbar" aria-label="Tiến độ bài học" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      <span class="ls-n">${pos}/${total}</span></div>
    <div class="ls-body" id="ls-body">${body}</div>
    <div class="ls-foot" id="ls-foot">${foot}</div></div>`;
}

const sayBtn = (text, label = "Nghe", cls = "") => text ? `<button type="button" class="play ${cls}" data-say="${esc(text)}" aria-label="${esc(label)}: ${esc(text)}">${SPK}<span>${esc(label)}</span></button>` : "";
const head = (kind, extra = "") => `<p class="ls-k">${LABEL[kind]}${extra}</p>`;

/** One exercise. `st`: { phase: "ask"|"fb", given, placed (tile indexes), matched (Set of ids), pick }. */
export function exerciseHtml(ex, st) {
  const fb = st.phase === "fb";
  const optBtns = (opts, lang) => `<div class="ls-opts${opts.length > 3 ? " grid" : ""}${opts.some((o) => o.length > 34) ? " long" : ""}">${opts.map((o, i) => {
    const cls = fb ? (o === ex.answer ? " ok" : o === st.given ? " no" : " off") : "";
    return `<button type="button" class="ls-opt${cls}" data-opt="${i}"${fb ? " disabled" : ""}${lang ? ` lang="${lang}"` : ""}><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`;
  }).join("")}</div>`;
  switch (ex.kind) {
    case "learn":
      return head("learn") + `<div class="ls-learn">
        <p class="ls-en" lang="en">${esc(ex.en)}</p>${ex.ipa ? `<p class="ipa">${esc(ex.ipa)}</p>` : ""}
        <p class="ls-vi">${esc(ex.vi)}</p>
        <div class="ls-says">${sayBtn(ex.say)}${ex.say ? `<button type="button" class="play" data-say="${esc(ex.say)}" data-slow aria-label="Nghe chậm: ${esc(ex.say)}">${TURTLE}<span>Chậm</span></button>` : ""}</div>
        ${ex.ex ? `<blockquote class="ls-ex"><span lang="en">${esc(ex.ex[0])}</span><span>${esc(ex.ex[1])}</span></blockquote>` : ""}</div>`;
    case "choose":
      return head("choose") + `<p class="ls-q">${esc(ex.prompt)}</p>` + optBtns(ex.options, "en");
    case "listen":
      return head("listen") + `<div class="ls-hear"><button type="button" class="ls-big" data-say="${esc(ex.say)}" aria-label="Nghe lại">${SPK}</button>
        <button type="button" class="ls-slow" data-say="${esc(ex.say)}" data-slow aria-label="Nghe chậm">${TURTLE}</button>
        ${fb ? `<p class="ls-en" lang="en">${esc(ex.en)}</p>` : '<p class="ls-hint">Bấm để nghe lại · phím Space</p>'}</div>` + optBtns(ex.options);
    case "natural":
      return head("natural") + `<p class="ls-q sm">Bạn muốn nói: <b>${esc(ex.prompt)}</b></p>` + optBtns(ex.options, "en");
    case "cloze": {
      const gap = fb ? `<span class="gap ${st.given === ex.answer ? "ok" : "no"}">${esc(ex.answer)}</span>` : `<span class="gap" aria-label="chỗ trống">${st.given ? esc(st.given) : "&nbsp;"}</span>`;
      return head("cloze") + `<p class="ls-cl" lang="en">${esc(ex.before)}${gap}${esc(ex.after)}</p><p class="ls-tr">${esc(ex.vi)}</p>` +
        optBtns(ex.options, "en");
    }
    case "build": {
      const placed = st.placed || [];
      const line = placed.map((i) => `<button type="button" class="tile" data-unplace="${i}"${fb ? " disabled" : ""} lang="en">${esc(ex.tiles[i])}</button>`).join("");
      const bank = ex.tiles.map((t, i) => `<button type="button" class="tile${placed.includes(i) ? " used" : ""}" data-place="${i}"${placed.includes(i) || fb ? " disabled" : ""} lang="en"${placed.includes(i) ? ' aria-hidden="true" tabindex="-1"' : ""}>${esc(t)}</button>`).join("");
      return head("build") + `<p class="ls-q">${esc(ex.prompt)}</p>
        <div class="ls-line${fb ? (st.ok ? " ok" : " no") : ""}" aria-label="Câu bạn xếp" aria-live="polite">${line || '<span class="ls-ph">Chạm vào các từ bên dưới</span>'}</div>
        <div class="ls-bank" aria-label="Các từ">${bank}</div>`;
    }
    case "match": {
      const m = st.matched || new Set();
      const col = (list, side) => list.map((x) => {
        const done = m.has(x.e), sel = st.pick && st.pick.side === side && st.pick.e === x.e, bad = st.bad && st.bad[side] === x.e;
        return `<button type="button" class="mt${done ? " done" : ""}${sel ? " sel" : ""}${bad ? " bad" : ""}" data-mt="${side}" data-e="${esc(x.e)}"${done ? " disabled" : ""}${side === "l" ? ' lang="en"' : ""}>${esc(side === "l" ? x.en : x.vi)}</button>`;
      }).join("");
      return head("match") + `<p class="ls-tr">Chạm một câu tiếng Anh, rồi chạm nghĩa của nó.</p><div class="ls-match"><div>${col(ex.left, "l")}</div><div>${col(ex.right, "r")}</div></div>`;
    }
  }
  return "";
}

const PRAISE = ["Chính xác!", "Hay lắm!", "Chuẩn rồi!", "Tuyệt!", "Đúng rồi!"];
/** The bar under the exercise: check button while answering, then right/wrong with the answer. */
export function footHtml(ex, st, praiseIndex = 0) {
  if (ex.kind === "learn") return `<div class="ls-fb"><span></span><button type="button" class="btn pri ls-next" data-next>Tiếp tục</button></div>`;
  if (st.phase !== "fb") {
    if (ex.kind === "build") return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-skip>Bỏ qua</button><button type="button" class="btn pri ls-next" data-check${(st.placed || []).length ? "" : " disabled"}>Kiểm tra</button></div>`;
    if (ex.kind === "match") return `<div class="ls-fb"><span class="ls-tr">${(st.matched || new Set()).size}/${ex.left.length} cặp</span><span></span></div>`;
    return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-skip>Không biết</button><span></span></div>`;
  }
  const right = ex.kind === "build" ? ex.full : ex.kind === "match" ? "" : ex.kind === "cloze" ? ex.before + ex.answer + ex.after : ex.answer;
  const msg = st.ok
    ? `<b class="ls-say">${PRAISE[praiseIndex % PRAISE.length]}</b>${ex.kind === "listen" ? `<span lang="en">${esc(ex.en)}</span>` : ex.kind === "match" ? "" : ex.note && ex.kind !== "choose" ? `<span>${esc(ex.note)}</span>` : ""}`
    : `<b class="ls-say">${ex.kind === "match" ? "Có cặp ghép nhầm" : "Chưa đúng. Đáp án:"}</b>${right ? `<span lang="en" class="ls-right">${esc(right)}</span>` : ""}${ex.note && ex.kind !== "listen" ? `<span>${esc(ex.note)}</span>` : ""}`;
  return `<div class="ls-fb ${st.ok ? "ok" : "no"}" role="status"><div class="ls-msg">${hoi(st.ok ? "happy" : "think")}<div>${msg}</div>${ex.say ? sayBtn(ex.say, "Nghe", "sm") : ""}</div>
    <button type="button" class="btn pri ls-next" data-next>${st.ok ? "Tiếp tục" : "Đã hiểu"}</button></div>`;
}

/* ---------- end ---------- */

export function endHtml({ right, total, secs, phrases, missed }) {
  const acc = total ? Math.round((right / total) * 100) : 100;
  const t = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return `<div class="ls-end">${hoi("happy")}
    <h2>${acc >= 90 ? "Xuất sắc!" : acc >= 70 ? "Làm tốt lắm!" : "Xong bài học!"}</h2>
    <div class="ls-score"><div><b>${acc}%</b><span>chính xác</span></div><div><b>${phrases.length}</b><span>câu đã ôn</span></div><div><b>${t}</b><span>thời gian</span></div></div>
    <ul class="ls-done">${phrases.map((p) => `<li><a href="${entryUrl(p)}" lang="en">${hwHtml(p)}</a><span class="mn">${esc(p.vi)}</span>
      <span class="bk-mark ${missed.has(p.id) ? "m-due" : "m-known"}">${missed.has(p.id) ? "Ôn lại sớm" : "Nhớ rồi"}</span></li>`).join("")}</ul>
    <div class="rv-acts"><button type="button" class="btn pri" data-start="lesson">Học tiếp</button><button type="button" class="btn" data-home>Về trang Ôn tập</button></div></div>`;
}
