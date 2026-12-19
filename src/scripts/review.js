/* Ôn tập: flashcards with spaced repetition (see src/lib/srs.js). Progress is saved per card,
   and synced to the account when signed in. Keys: Space/Enter flips, 1 = Chưa nhớ, 2 = Nhớ rồi. */
import { store, onState, loadPhrases, renderInto } from "./core.js";
import { queue, grade, stats, dayStr, NEW_PER_DAY } from "../lib/srs.js";
import { esc, num } from "../lib/text.js";
import { REGN, SPK, hoi, empty, entryUrl, kindLabel, hwHtml } from "../lib/views.js";
import { sayText } from "../lib/collections.js";

const NEW_KEY = "hieuy:new-today";
function newToday() {
  try { const v = JSON.parse(localStorage.getItem(NEW_KEY) || "null"); return v && v.d === dayStr() ? v.n : 0; } catch { return 0; }
}
function countNew() {
  try { localStorage.setItem(NEW_KEY, JSON.stringify({ d: dayStr(), n: newToday() + 1 })); } catch { /* ignore */ }
}

export async function init() {
  const root = document.getElementById("review");
  let data;
  try { data = await loadPhrases(); }
  catch { root.innerHTML = empty("Không tải được từ điển. Kiểm tra kết nối mạng rồi tải lại trang."); return; }
  const { entries, byId } = data;

  let src = sessionStorage.getItem("hieuy-deck") || "all";
  // /on-tap?bo=<fav|list id|all>: Sổ tay's "Ôn danh sách này" picks the deck.
  const bo = new URL(location.href).searchParams.get("bo");
  if (bo) {
    src = bo;
    try { sessionStorage.setItem("hieuy-deck", bo); } catch { /* ignore */ }
    history.replaceState({}, "", "/on-tap");
  }
  let session = [], pos = 0, flipped = false, done = 0, mode = "due";
  // Motion: the graded card leaves (left for "Chưa nhớ", right for "Nhớ rồi"), the next one comes
  // in, the bar fills from where it was. paint() redraws everything, so each of these starts from
  // the old state by hand. No motion when the visitor asks for less.
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let busy = false, barFrom = null, enter = false;

  function sourceIds() {
    const s = store.state;
    if (src === "fav") return s.fav.filter((id) => byId.has(id));
    const l = s.lists.find((x) => x.id === src);
    if (l) return l.items.filter((id) => byId.has(id));
    src = "all";
    return entries.map((p) => p.id);
  }
  function start(m = "due") {
    mode = m;
    const ids = sourceIds(), rev = store.state.review;
    if (m === "due") session = queue(ids, rev, dayStr(), Math.max(0, NEW_PER_DAY - newToday()));
    else if (m === "new") session = ids.filter((id) => !rev[id]).slice(0, NEW_PER_DAY);
    else session = ids.filter((id) => rev[id]).sort((a, b) => (rev[a].d < rev[b].d ? -1 : 1)).slice(0, 20);
    pos = 0; flipped = false; done = 0; barFrom = null;
    paint();
  }

  function paint() {
    const s = store.state;
    const tabs = [["all", "Tất cả"], ["fav", "Yêu thích"]].concat(s.lists.map((l) => [l.id, l.name]));
    const st = stats(sourceIds(), s.review);
    let h = `<div class="tabs" role="group" aria-label="Chọn bộ thẻ">${tabs.map(([k, label]) => `<button type="button" class="tab" data-ds="${esc(k)}" aria-pressed="${src === k}">${esc(label)}</button>`).join("")}</div>`;
    h += `<p class="rv-stats"><span><b>${st.due}</b> đến hạn</span><span><b>${st.unseen}</b> chưa học</span><span><b>${st.learned}</b>/${st.total} đã thuộc</span></p>`;

    if (!st.total) {
      h += empty(src === "fav" ? "Bạn chưa lưu mục nào. Chọn “Tất cả”, hoặc lưu vài câu trước." : "Danh sách này đang trống.");
      return renderInto(root, h);
    }
    const p = byId.get(session[pos]);
    if (!p) {
      h += `<div class="done${done && barFrom != null ? " fresh" : ""}">${hoi("happy")}<h2>${done ? "Xong phần hôm nay" : "Hôm nay không có thẻ đến hạn"}</h2>
        <p>${done ? `Bạn vừa ôn ${done} thẻ. ` : ""}${st.due ? `Còn ${st.due} thẻ đến hạn.` : "Những thẻ đã nhớ sẽ tự quay lại khi đến hạn."}</p>
        <div class="row">
          ${st.unseen ? `<button type="button" class="btn pri" data-more="new">Học thêm ${Math.min(NEW_PER_DAY, st.unseen)} câu mới</button>` : ""}
          ${st.seen ? '<button type="button" class="btn" data-more="practice">Ôn lại thêm, không chờ đến hạn</button>' : ""}
        </div></div>`;
      return renderInto(root, h);
    }
    const r = s.review[p.id];
    h += `<div class="deckwrap"><div class="stage">
      <button type="button" class="card${flipped ? " on" : ""}${enter ? " in" : ""}" id="card">
        <span class="face f" aria-hidden="${flipped}"><span class="eyebrow">${kindLabel(p)} · ${REGN[p.r]}${r ? "" : " · Mới"}</span><span class="q">${esc(p.vi)}</span><span class="eyebrow">Chạm để lật</span></span>
        <span class="face b" aria-hidden="${!flipped}"><span class="eyebrow">Tiếng Anh</span><span class="h" lang="en">${hwHtml(p)}</span><span class="x"><span lang="en">${esc(p.ex[0][0])}</span><span lang="vi">${esc(p.ex[0][1])}</span></span></span>
      </button></div>
      <div class="ctrl">
        <span class="prog">${num(pos)} / ${session.length < 10 ? "0" : ""}${session.length}</span>
        <div class="bar"><i style="width:${pct()}%"></i></div>
        ${flipped
          ? `<div class="grade"><button type="button" class="btn no" data-grade="0">Chưa nhớ<kbd>1</kbd></button><button type="button" class="btn pri" data-grade="1">Nhớ rồi<kbd>2</kbd></button></div>`
          : '<button type="button" class="btn pri" data-flip>Lật thẻ</button>'}
        <button type="button" class="btn" data-say="${esc(sayText(p) || p.ex[0][0])}">${SPK}Nghe</button>
        <a class="btn ghost" href="${entryUrl(p)}">Mở mục này</a>
      </div></div>`;
    renderInto(root, h);
    enter = false;
    const bar = root.querySelector(".bar i");
    if (bar && barFrom != null && barFrom !== pct() && !calm()) {
      bar.style.width = barFrom + "%";
      void bar.offsetWidth;
      bar.style.width = pct() + "%";
    }
    barFrom = null;
  }
  function pct() { return session.length ? Math.round((pos / session.length) * 100) : 0; }

  function flip() {
    if (busy) return;
    flipped = !flipped;
    paint();
    const card = root.querySelector("#card");
    if (card && !calm()) { // turn it from the side it was on
      card.classList.toggle("on", !flipped);
      void card.offsetWidth;
      card.classList.toggle("on", flipped);
    }
    root.querySelector(flipped ? "[data-grade='1']" : "#card")?.focus();
  }
  function answer(knew) {
    if (busy) return;
    const id = session[pos];
    const cur = store.state.review[id];
    if (!cur) countNew();
    const next = grade(cur, knew);
    store.apply({ t: "rev", e: id, b: next.b, d: next.d });
    if (!knew && mode === "due" && session.indexOf(id, pos + 1) < 0) session.push(id); // see it again this session
    const advance = () => {
      busy = false;
      barFrom = pct();
      done++; pos++; flipped = false; enter = !!session[pos] && !calm();
      paint();
      (root.querySelector("#card") || root.querySelector(".done .btn"))?.focus();
    };
    const stage = root.querySelector(".stage");
    if (!stage || calm()) return advance();
    busy = true;
    stage.classList.add(knew ? "out-r" : "out-l");
    setTimeout(advance, 260);
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.ds) { src = d.ds; try { sessionStorage.setItem("hieuy-deck", src); } catch { /* ignore */ } return start(); }
    if (b.id === "card" || d.flip != null) return flip();
    if (d.grade) return answer(d.grade === "1");
    if (d.more) return start(d.more);
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input,textarea,select") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!session[pos]) return;
    if (flipped && (e.key === "1" || e.key === "2")) { e.preventDefault(); answer(e.key === "2"); }
    else if (!flipped && (e.key === " " || e.key === "Enter") && !e.target.closest("button,a")) { e.preventDefault(); flip(); }
  });

  // Lists and favourites can change in another tab or after sync; keep the deck tabs current,
  // but don't reshuffle the session under the visitor's hands.
  onState(() => { if (!busy) paint(); });
  start();
}
