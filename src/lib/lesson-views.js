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
  register: "Chọn sắc thái",
  order: "Xếp từ nhẹ tới mạnh",
  dictate: "Nghe rồi gõ lại",
  speak: "Nói thử",
};
export const KIND_NAME = { choose: "Chọn câu", listen: "Nghe", natural: "Câu tự nhiên", cloze: "Điền chỗ trống", build: "Xếp câu", match: "Ghép cặp", register: "Sắc thái", order: "Nhẹ → mạnh", dictate: "Nghe gõ lại", speak: "Nói thử" };
const MIC = '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

/* ---------- start screen ---------- */

/** Deck chips (everything, favourites, lists) and, behind "Chủ đề, bộ sưu tập", a panel of
    the topics, phrasal verbs and collections. `units`: [{ key, name, group }]. */
export function deckHtml(src, lists, units, open = false) {
  const chips = [["all", "Tất cả"], ["fav", "Yêu thích"]].concat(lists.map((l) => [l.id, l.name]));
  const picked = units.find((u) => u.key === src);
  const groups = [["topic", "Chủ đề"], ["pv", "Cụm động từ"], ["col", "Bộ sưu tập"]];
  const panel = open ? `<div class="rv-menu" id="rv-menu" role="group" aria-label="Chủ đề và bộ sưu tập">${groups.map(([g, label]) => {
    const list = units.filter((u) => u.group === g);
    return list.length ? `<p class="eyebrow">${label}</p><div class="rv-menu-c">${list.map((u) =>
      `<button type="button" class="bk-chip sm" data-ds="${esc(u.key)}" aria-pressed="${u.key === src}">${esc(u.name)}</button>`).join("")}</div>` : "";
  }).join("")}</div>` : "";
  return `<div class="rv-decks"><div class="rv-chips" role="group" aria-label="Học phần nào">` +
    chips.map(([k, label]) => `<button type="button" class="bk-chip" data-ds="${esc(k)}" aria-pressed="${src === k}">${esc(label)}</button>`).join("") +
    `<button type="button" class="bk-chip rv-more${picked ? " on" : ""}" data-menu aria-expanded="${open}"${open ? ' aria-controls="rv-menu"' : ""}>${esc(picked ? picked.name : "Chủ đề, bộ sưu tập")}${CARET}</button>` +
    `</div>${panel}</div>`;
}
const CARET = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
export const FLAME = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.5c.6 3.2 4.9 5.6 4.9 10.6a4.9 4.9 0 0 1-9.8 0c0-2.2 1-3.8 2.3-5 .2 1.6.9 2.7 2 3.2-.5-3.4.1-6.3.6-8.8z" fill="#E7B832"/><path d="M12 13.2c.3 1.6 2.3 2.5 2.3 4.6a2.3 2.3 0 0 1-4.6 0c0-1.2.8-2 1.5-2.5.1.6.4 1 .8 1.2 0-1.3-.2-2.3 0-3.3z" fill="#C23F2A"/></svg>';

/** A ring that fills to `pct` (0–100), with HTML in the middle. */
export function ringHtml(pct, inner, size = 92) {
  const r = 40, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, pct)) / 100);
  return `<span class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" class="ring-bg"/><circle cx="50" cy="50" r="${r}" class="ring-fg" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><span class="ring-in">${inner}</span></span>`;
}

/** Today: XP toward the daily goal, the streak, the last 7 days, goal and sound settings.
    `t`: { xp, goal, streak, best, risk, week: [{ label, xp, hit, today }], sound, goals: [{ xp, name, note }] } */
export function todayHtml(t) {
  const pct = Math.round((t.xp / t.goal) * 100);
  const msg = t.xp >= t.goal ? "Đạt mục tiêu hôm nay rồi!" : t.xp ? `Còn ${t.goal - t.xp} XP nữa là đạt mục tiêu.` : t.risk ? `Học một bài để giữ chuỗi ${t.streak} ngày.` : "Một bài ngắn là bắt đầu được rồi.";
  return `<section class="rv-today${t.xp >= t.goal ? " hit" : ""}" aria-label="Hôm nay">
    <div class="rv-goal">${ringHtml(pct, `<b>${t.xp}</b><small>/${t.goal} XP</small>`)}
      <div><p class="eyebrow">Hôm nay</p><p class="rv-goal-m">${msg}</p></div></div>
    <div class="rv-streak${t.streak ? "" : " zero"}">${FLAME}<div><p><b>${t.streak}</b> ngày liên tiếp</p>${t.best > t.streak ? `<small>Kỷ lục ${t.best} ngày</small>` : ""}</div></div>
    <ol class="rv-week" aria-label="7 ngày qua">${t.week.map((d) => `<li class="${d.hit ? "hit" : d.xp ? "some" : ""}${d.today ? " now" : ""}" title="${d.xp} XP"><span>${d.label}</span><i></i><span class="sr-only">${d.xp ? `${d.xp} XP${d.hit ? ", đạt mục tiêu" : ""}` : "chưa học"}</span></li>`).join("")}</ol>
    <details class="rv-set"${t.setOpen ? " open" : ""}><summary>Mục tiêu <b>${t.goal} XP</b>/ngày · Âm thanh ${t.sound ? "bật" : "tắt"}${t.canSpeak ? ` · Luyện nói ${t.speak ? "bật" : "tắt"}` : ""}</summary><div class="rv-goals" role="group" aria-label="Mục tiêu mỗi ngày">${t.goals.map((g) =>
      `<button type="button" class="rv-g" data-goal="${g.xp}" aria-pressed="${g.xp === t.goal}" title="${esc(g.note)}"><b>${g.xp} XP</b><span>${esc(g.name)}</span></button>`).join("")}</div>
      <button type="button" class="rv-snd" data-sound aria-pressed="${t.sound}">${t.sound ? SPK : MUTE}<span>Âm thanh: ${t.sound ? "bật" : "tắt"}</span></button>${t.canSpeak ? `
      <button type="button" class="rv-snd" data-speak-set aria-pressed="${!!t.speak}">${MIC}<span>Luyện nói: ${t.speak ? "bật" : "tắt"}</span></button>` : `
      <p class="rv-nospeak">${MIC}<span>Luyện nói cần trình duyệt nhận dạng giọng nói: Chrome, Edge hoặc Safari. Trình duyệt này (hoặc trình duyệt trong app như Facebook, Zalo) chưa hỗ trợ.</span></p>`}</details>
  </section>`;
}
const MUTE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';

/** The next lesson for the chosen deck, or what to do when nothing is waiting.
    `deck`: the deck's name; `dueN`/`weakN`: phrases due today / often missed in this deck. */
export function hubHtml({ st, next, dueN, newN, practice, deck = "", due = 0, weak = 0, mood = "happy" }) {
  const stats = `<p class="rv-stats"><span><b>${st.due}</b> đến hạn</span><span><b>${st.unseen}</b> chưa học</span><span><b>${st.learned}</b>/${st.total} đã thuộc</span></p>`;
  if (!st.total) return stats + `<div class="rv-hub empty-hub">${hoi("think")}<div><h2>Phần này chưa có câu nào</h2><p>Chọn “Tất cả”, một chủ đề, hoặc lưu vài câu vào sổ tay trước.</p></div></div>`;
  const dueBtn = due ? `<button type="button" class="btn" data-start="due">Ôn hôm nay <span class="ct">${due}</span></button>` : "";
  const weakBtn = weak ? `<button type="button" class="btn" data-start="weak">Luyện câu hay sai <span class="ct">${weak}</span></button>` : "";
  if (!next) {
    return stats + `<div class="rv-hub">${hoi("happy")}<div class="rv-hub-t"><p class="eyebrow">${esc(deck)}</p><h2>Xong hết phần đến hạn rồi</h2>
      <p>Những câu đã học sẽ tự quay lại đúng lúc sắp quên.${st.unseen ? "" : " Phần này bạn đã học hết câu mới."}</p>
      <div class="rv-acts">${practice ? '<button type="button" class="btn pri" data-start="practice">Luyện thêm câu đã học</button>' : ""}
      ${st.unseen ? '<button type="button" class="btn" data-start="extra">Học thêm câu mới</button>' : ""}${weakBtn}</div></div></div>`;
  }
  const parts = [dueN ? `${dueN} câu cần ôn` : "", newN ? `${newN} câu mới` : ""].filter(Boolean).join(", ");
  return stats + `<div class="rv-hub">${hoi(mood)}<div class="rv-hub-t"><p class="eyebrow">Bài học tiếp theo · ${esc(deck)}</p>
    <h2>${next} câu · khoảng ${Math.max(2, Math.round(next * 0.7))} phút</h2>
    <p>${parts}. Mỗi câu được hỏi theo hai cách: nhận ra, rồi tự nhớ lại.</p>
    <ul class="rv-kinds" aria-label="Các dạng bài">${["choose", "listen", "cloze", "build", "match", "natural", "register", "order", "dictate"].map((k) => `<li>${KIND_NAME[k]}</li>`).join("")}</ul>
    <div class="rv-acts"><button type="button" class="btn pri rv-go" data-start="lesson">Học tiếp</button>${dueBtn}${weakBtn}</div></div></div>`;
}

/** The path: every topic, phrasal verbs, then the collections, each a stretch of lessons.
    `units`: [{ key, name, total, seen, learned }]; `cur`: the chosen deck; `all`: show every unit. */
export function pathHtml(units, cur, all = false) {
  const lastStarted = units.reduce((m, u, i) => (u.seen ? i : m), -1);
  const firstNew = units.findIndex((u) => !u.seen);
  const show = (u, i) => all || i < 4 || u.seen || u.key === cur || i === firstNew;
  const row = (u, i) => {
    const lessons = Math.max(1, Math.ceil(u.total / 5)), step = Math.min(lessons, Math.floor(u.seen / 5) + (u.seen < u.total ? 1 : 0));
    const pct = u.total ? Math.round((u.learned / u.total) * 100) : 0;
    const state = u.total && u.learned === u.total ? "done" : u.seen ? "go" : "";
    const label = state === "done" ? "Ôn lại" : u.seen ? "Học tiếp" : "Bắt đầu";
    const meta = u.seen ? `Bài ${step}/${lessons} · ${u.seen}/${u.total} câu đã học · ${u.learned} đã thuộc` : `${u.total} câu · ${lessons} bài`;
    return `<li class="unit${state ? " " + state : ""}${u.key === cur ? " cur" : ""}">
      <span class="unit-n">${ringHtml(pct, state === "done" ? "✓" : `${i + 1}`, 48)}</span>
      <div class="unit-t"><b>${esc(u.name)}</b><span>${meta}</span><span class="unit-bar" aria-hidden="true"><i style="width:${u.total ? Math.round((u.seen / u.total) * 100) : 0}%"></i><i style="width:${pct}%"></i></span></div>
      <button type="button" class="btn${u.key === cur || (state === "go" && i === lastStarted) ? " pri" : ""}" data-unit="${esc(u.key)}" aria-label="${label}: ${esc(u.name)}">${label}</button></li>`;
  };
  return `<section class="rv-path" aria-labelledby="rv-path-h"><div class="rv-path-h"><h2 id="rv-path-h">Lộ trình</h2>
    <p>Mỗi chủ đề là một chặng vài bài. Vòng tròn đầy dần khi bạn thuộc câu.</p></div>
    <ol class="units">${units.map((u, i) => (show(u, i) ? row(u, i) : "")).join("")}</ol>
    ${units.some((u, i) => !show(u, i)) ? `<button type="button" class="btn ghost rv-all" data-path-all>Xem toàn bộ lộ trình (${units.length} chặng)</button>` : ""}</section>`;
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
    case "register":
      return head("register") + `<p class="ls-q sm">Hai câu cùng ý “<b>${esc(ex.prompt.replace(/[.!?…]+$/, ""))}</b>”. Câu nào <b>${ex.casual ? "thân mật hơn" : "lịch sự, trang trọng hơn"}</b>?</p>
        <p class="ls-tr">${ex.casual ? "Như khi nhắn cho bạn thân." : "Như khi nói với sếp hay khách hàng."}</p>` + optBtns(ex.options, "en");
    case "dictate":
      return head("dictate") + `<div class="ls-hear"><button type="button" class="ls-big" data-say="${esc(ex.say)}" aria-label="Nghe lại">${SPK}</button>
        <button type="button" class="ls-slow" data-say="${esc(ex.say)}" data-slow aria-label="Nghe chậm">${TURTLE}</button>
        <p class="ls-hint">Nghe, rồi gõ đúng câu tiếng Anh. Sai một chữ cái vẫn được tính.</p></div>
        <label class="sr-only" for="ls-type">Câu bạn nghe được</label>
        <input id="ls-type" class="ls-type${fb ? (st.ok ? " ok" : " no") : ""}" type="text" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Gõ câu bạn nghe được" value="${esc(st.given || "")}"${fb ? " disabled" : ""}>`;
    case "speak":
      return head("speak") + `<p class="ls-q">${esc(ex.prompt)}</p><div class="ls-hear">
        <button type="button" class="ls-big ls-mic${st.listening ? " ing" : ""}" data-mic aria-label="${st.listening ? "Đang nghe, bấm để dừng" : "Bấm rồi nói câu tiếng Anh"}"${fb ? " disabled" : ""}>${MIC}</button>
        <p class="ls-hint">${st.listening ? "Đang nghe… nói câu tiếng Anh đi" : st.heard ? `Máy nghe được: “<span lang="en">${esc(st.heard)}</span>”` : "Bấm micro rồi nói câu tiếng Anh. Bài này không tính điểm."}</p></div>`;
    case "order":
    case "build": {
      const placed = st.placed || [];
      const line = placed.map((i) => `<button type="button" class="tile" data-unplace="${i}"${fb ? " disabled" : ""} lang="en">${esc(ex.tiles[i])}</button>`).join("");
      const bank = ex.tiles.map((t, i) => `<button type="button" class="tile${placed.includes(i) ? " used" : ""}" data-place="${i}"${placed.includes(i) || fb ? " disabled" : ""} lang="en"${placed.includes(i) ? ' aria-hidden="true" tabindex="-1"' : ""}>${esc(t)}</button>`).join("");
      const ord = ex.kind === "order";
      return head(ex.kind) + (ord ? `<p class="ls-q sm">${esc(ex.prompt)}</p><p class="ls-tr">Chạm từ nhẹ nhất trước, mạnh nhất sau cùng.</p>` : `<p class="ls-q">${esc(ex.prompt)}</p>`) + `
        <div class="ls-line${ord ? " ord" : ""}${fb ? (st.ok ? " ok" : " no") : ""}" aria-label="${ord ? "Thứ tự bạn xếp" : "Câu bạn xếp"}" aria-live="polite">${line || `<span class="ls-ph">${ord ? "Nhẹ nhất → mạnh nhất" : "Chạm vào các từ bên dưới"}</span>`}</div>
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
export function footHtml(ex, st, praiseIndex = 0, combo = 0) {
  if (ex.kind === "learn") return `<div class="ls-fb"><span></span><button type="button" class="btn pri ls-next" data-next>Tiếp tục</button></div>`;
  if (st.phase !== "fb") {
    if (ex.kind === "build" || ex.kind === "order") {
      const ready = ex.kind === "order" ? (st.placed || []).length === ex.tiles.length : (st.placed || []).length;
      return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-skip>Bỏ qua</button><button type="button" class="btn pri ls-next" data-check${ready ? "" : " disabled"}>Kiểm tra</button></div>`;
    }
    if (ex.kind === "dictate") return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-skip>Không nghe rõ</button><button type="button" class="btn pri ls-next" data-check>Kiểm tra</button></div>`;
    if (ex.kind === "speak") return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-nospeak>Không nói được lúc này</button><span></span></div>`;
    if (ex.kind === "match") return `<div class="ls-fb"><span class="ls-tr">${(st.matched || new Set()).size}/${ex.left.length} cặp</span><span></span></div>`;
    return `<div class="ls-fb"><button type="button" class="btn ghost ls-skip" data-skip>Không biết</button><span></span></div>`;
  }
  const right = ex.kind === "build" || ex.kind === "order" ? ex.full : ex.kind === "match" ? "" : ex.kind === "cloze" ? ex.before + ex.answer + ex.after : ex.answer;
  // typed or said with a small slip: right, but show how it is spelled
  const close = st.ok && st.close ? `<span>Gần đúng! Viết đúng là <b lang="en">${esc(ex.answer)}</b></span>` : "";
  const msg = st.ok
    ? `<b class="ls-say">${PRAISE[praiseIndex % PRAISE.length]}${combo >= 3 ? ` <span class="ls-combo">${combo} câu đúng liền</span>` : ""}</b>${close}${ex.kind === "listen" ? `<span lang="en">${esc(ex.en)}</span>` : ex.kind === "match" ? "" : ex.kind === "speak" || ex.kind === "dictate" ? (close ? "" : `<span lang="en">${esc(ex.answer)}</span>`) : ex.note && ex.kind !== "choose" ? `<span>${esc(ex.note)}</span>` : ""}`
    : `<b class="ls-say">${ex.kind === "match" ? "Có cặp ghép nhầm" : ex.kind === "speak" ? "Chưa nghe ra câu đó. Câu đúng:" : "Chưa đúng. Đáp án:"}</b>${right ? `<span lang="en" class="ls-right">${esc(right)}</span>` : ""}${ex.note && ex.kind !== "listen" ? `<span>${esc(ex.note)}</span>` : ""}`;
  return `<div class="ls-fb ${st.ok ? "ok" : "no"}" role="status"><div class="ls-msg">${hoi(st.ok ? (combo >= 3 ? "wave" : "happy") : "think")}<div>${msg}</div></div>
    <button type="button" class="btn pri ls-next" data-next>${st.ok ? "Tiếp tục" : "Đã hiểu"}</button></div>`;
}

/* ---------- end ---------- */

/** `xp`: { got, today, goal, streak, streakUp, goalHit } from src/lib/progress.js.
    `trial`: a lesson done signed out, which kept nothing. */
export function endHtml({ right, total, secs, phrases, missed, xp, trial = false }) {
  const acc = total ? Math.round((right / total) * 100) : 100;
  const t = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const party = xp && (xp.goalHit || xp.streakUp);
  const news = xp ? [
    xp.goalHit ? `<p class="ls-news goal">${ringHtml(100, "✓", 34)}<span><b>Đạt mục tiêu hôm nay!</b> ${xp.today}/${xp.goal} XP</span></p>` : "",
    xp.streakUp ? `<p class="ls-news streak">${FLAME}<span><b>Chuỗi ${xp.streak} ngày!</b> ${xp.streak > 1 ? "Mai học tiếp để giữ chuỗi nhé." : "Ngày đầu tiên của chuỗi."}</span></p>` : "",
  ].join("") : "";
  return `<div class="ls-end${party ? " party" : ""}">${party ? confetti() : ""}${hoi(party || acc >= 90 ? "wave" : "happy")}
    <h2>${acc >= 90 ? "Xuất sắc!" : acc >= 70 ? "Làm tốt lắm!" : "Xong bài học!"}</h2>
    <div class="ls-score">${xp ? `<div class="xp"><b>+${xp.got}</b><span>XP</span></div>` : ""}<div><b>${acc}%</b><span>chính xác</span></div><div><b>${phrases.length}</b><span>câu đã ôn</span></div><div><b>${t}</b><span>thời gian</span></div></div>
    ${news}
    <ul class="ls-done">${phrases.map((p) => `<li><a href="${entryUrl(p)}" lang="en">${hwHtml(p)}</a><span class="mn">${esc(p.vi)}</span>
      <span class="bk-mark ${missed.has(p.id) ? "m-due" : "m-known"}">${missed.has(p.id) ? (trial ? "Còn vấp" : "Ôn lại sớm") : "Nhớ rồi"}</span></li>`).join("")}</ul>
    ${trial ? `<p class="ls-news trial"><span><b>Bài thử không được lưu.</b> Đăng nhập để HieuRoi nhớ câu nào bạn đã thuộc, nhắc lại câu sắp quên, và giữ XP cùng chuỗi ngày học trên mọi thiết bị.</span></p>
    <div class="rv-acts"><button type="button" class="btn pri" data-login>Đăng nhập bằng Google</button><button type="button" class="btn" data-start="trial">Thử bài khác</button></div></div>` : `
    <div class="rv-acts"><button type="button" class="btn pri" data-start="lesson">Học tiếp</button><button type="button" class="btn" data-home>Về trang Ôn tập</button></div></div>`}`;
}
/** Signed out: Ôn tập needs an account, so each person's progress is theirs alone. */
export function gateHtml() {
  return `<div class="rv-hub rv-gate">${hoi("wave")}<div class="rv-hub-t">
    <p class="eyebrow">Ôn tập cần tài khoản</p>
    <h2>Đăng nhập để bắt đầu học</h2>
    <p>Tiến độ, XP và chuỗi ngày học gắn với tài khoản của bạn: dùng chung máy với người khác cũng không lẫn, và đổi sang điện thoại hay máy tính khác vẫn học tiếp được.</p>
    <ul class="rv-gate-list"><li>Bài học 5 câu, nhiều kiểu bài tập: chọn, nghe, điền, xếp câu, ghép cặp</li><li>Câu sắp quên tự quay lại đúng lúc</li><li>XP, mục tiêu mỗi ngày và chuỗi ngày học</li></ul>
    <div class="rv-acts"><button type="button" class="btn pri" data-login>Đăng nhập bằng Google</button><button type="button" class="btn" data-start="trial">Thử một bài, không cần đăng nhập</button></div>
    <p class="hint">Bài thử không lưu lại gì. Tra từ điển và Sổ tay vẫn dùng được khi chưa đăng nhập.</p>
  </div></div>`;
}
/** Paper bits in our colours, falling once (hidden when motion is reduced). */
function confetti() {
  const C = ["var(--green)", "var(--ochre)", "var(--red)", "var(--green-2)"];
  return `<div class="cf" aria-hidden="true">${Array.from({ length: 22 }, (_, i) =>
    `<i style="--x:${(i * 37) % 100}%;--d:${(i % 5) * 0.12}s;--r:${(i * 53) % 360}deg;--c:${C[i % 4]}"></i>`).join("")}</div>`;
}
