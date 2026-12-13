/* Ôn tập: flashcards with spaced repetition (see src/lib/srs.js). Progress is saved per card,
   and synced to the account when signed in. Keys: Space/Enter flips, 1 = Chưa nhớ, 2 = Nhớ rồi. */
import { store, onState, loadPhrases, renderInto } from "./core.js";
import { queue, grade, stats, dayStr, NEW_PER_DAY } from "../lib/srs.js";
import { esc, num } from "../lib/text.js";
import { REGN, SPK, ICON, hoi, empty, entryUrl } from "../lib/views.js";

const NEW_KEY = "hieuy:new-today";
const HELP_KEY = "hieuy:rv-help-seen";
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
  const params = new URL(location.href).searchParams;
  if (params.get("deck")) {
    src = params.get("deck");
    try { sessionStorage.setItem("hieuy-deck", src); } catch { /* ignore */ }
    history.replaceState(null, "", "/on-tap");
  }
  // The rules are shown once, then live behind the "?" button.
  let help = false;
  try { help = !localStorage.getItem(HELP_KEY); localStorage.setItem(HELP_KEY, "1"); } catch { /* ignore */ }
  let session = [], pos = 0, flipped = false, done = 0, mode = "due";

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
    pos = 0; flipped = false; done = 0;
    paint();
  }

  function paint() {
    const s = store.state;
    const decks = [["all", "Tất cả"], ["fav", "Yêu thích"]].concat(s.lists.map((l) => [l.id, l.name]));
    const st = stats(sourceIds(), s.review);
    let h = `<div class="rv-top">
      <div class="decks" role="group" aria-label="Chọn bộ thẻ">${decks.map(([k, label]) => `<button type="button" class="deck" data-ds="${esc(k)}" aria-pressed="${src === k}">${esc(label)}</button>`).join("")}</div>
      <p class="rv-stats"><span><b>${st.due}</b> đến hạn</span><span><b>${st.unseen}</b> chưa học</span><span><b>${st.learned}</b>/${st.total} đã thuộc</span></p>
      <button type="button" class="icon-btn" data-help aria-expanded="${help}" aria-controls="rv-help" aria-label="Cách ôn tập" title="Cách ôn tập">${ICON.help}</button>
    </div>
    <div class="rv-help" id="rv-help"${help ? "" : " hidden"}><p>Mặt trước là nghĩa tiếng Việt. Nghĩ xem tiếng Anh nói thế nào, lật thẻ, rồi chọn <b>Nhớ rồi</b> hoặc <b>Chưa nhớ</b>. Câu nhớ rồi quay lại sau vài ngày, câu chưa nhớ quay lại ngay. Phím tắt: <kbd>Space</kbd> lật thẻ, <kbd>1</kbd> chưa nhớ, <kbd>2</kbd> nhớ rồi.</p></div>`;

    if (!st.total) {
      h += `<div class="rv-body">${empty(src === "fav" ? "Bạn chưa lưu câu nào. Chọn “Tất cả”, hoặc lưu vài câu trước." : "Danh sách này đang trống.")}</div>`;
      return renderInto(root, h);
    }
    const p = byId.get(session[pos]);
    if (!p) {
      h += `<div class="rv-body"><div class="done">${hoi("happy")}<h2>${done ? "Xong phần hôm nay" : "Hôm nay không có thẻ đến hạn"}</h2>
        <p>${done ? `Bạn vừa ôn ${done} thẻ. ` : ""}${st.due ? `Còn ${st.due} thẻ đến hạn.` : "Những thẻ đã nhớ sẽ tự quay lại khi đến hạn."}</p>
        <div class="row">
          ${st.unseen ? `<button type="button" class="btn pri" data-more="new">Học thêm ${Math.min(NEW_PER_DAY, st.unseen)} câu mới</button>` : ""}
          ${st.seen ? '<button type="button" class="btn" data-more="practice">Ôn lại thêm, không chờ đến hạn</button>' : ""}
        </div></div></div>`;
      return renderInto(root, h);
    }
    const r = s.review[p.id];
    h += `<div class="rv-prog"><span class="prog">${num(pos)} / ${session.length < 10 ? "0" : ""}${session.length}</span><div class="bar"><i style="width:${Math.round((pos / session.length) * 100)}%"></i></div></div>
      <div class="stage">
      <button type="button" class="card${flipped ? " on" : ""}" id="card" aria-label="${flipped ? "Thẻ đã lật. Bấm để lật lại" : "Lật thẻ để xem câu tiếng Anh"}">
        <span class="face f" aria-hidden="${flipped}"><span class="eyebrow">${p.t === "w" ? "Từ" : "Cụm từ"} · ${REGN[p.r]}${r ? "" : " · Mới"}</span><span class="q">${esc(p.vi)}</span><span class="eyebrow">Chạm hoặc bấm Space để lật</span></span>
        <span class="face b" aria-hidden="${!flipped}"><span class="eyebrow">Tiếng Anh</span><span class="h" lang="en">${esc(p.en)}</span><span class="x">${esc(p.ex[0][0])}<span>${esc(p.ex[0][1])}</span></span></span>
      </button></div>
      <div class="ctrl">
        ${flipped
          ? `<button type="button" class="btn no" data-grade="0">Chưa nhớ<kbd>1</kbd></button><button type="button" class="btn pri" data-grade="1">Nhớ rồi<kbd>2</kbd></button>`
          : '<button type="button" class="btn pri wide" data-flip>Lật thẻ<kbd>Space</kbd></button>'}
        <button type="button" class="btn icon" data-say="${esc(p.en)}" aria-label="Nghe câu tiếng Anh" title="Nghe">${SPK}</button>
        <a class="btn icon ghost" href="${entryUrl(p)}" aria-label="Mở câu này" title="Mở câu này"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>
      </div>`;
    renderInto(root, h);
  }

  function flip() { flipped = !flipped; paint(); root.querySelector(flipped ? "[data-grade='1']" : "#card")?.focus(); }
  function answer(knew) {
    const id = session[pos];
    const cur = store.state.review[id];
    if (!cur) countNew();
    const next = grade(cur, knew);
    store.apply({ t: "rev", e: id, b: next.b, d: next.d });
    if (!knew && mode === "due" && session.indexOf(id, pos + 1) < 0) session.push(id); // see it again this session
    done++; pos++; flipped = false;
    paint();
    (root.querySelector("#card") || root.querySelector(".done .btn"))?.focus();
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.ds) { src = d.ds; try { sessionStorage.setItem("hieuy-deck", src); } catch { /* ignore */ } return start(); }
    if (b.id === "card" || d.flip != null) return flip();
    if (d.grade) return answer(d.grade === "1");
    if (d.more) return start(d.more);
    if (d.help != null) { help = !help; return paint(); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input,textarea,select") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!session[pos]) return;
    if (flipped && (e.key === "1" || e.key === "2")) { e.preventDefault(); answer(e.key === "2"); }
    else if (!flipped && (e.key === " " || e.key === "Enter") && !e.target.closest("button,a")) { e.preventDefault(); flip(); }
  });

  // Lists and favourites can change in another tab or after sync; keep the deck tabs current,
  // but don't reshuffle the session under the visitor's hands.
  onState(() => paint());
  start();
}
