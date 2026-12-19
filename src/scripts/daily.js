/* Câu hôm nay (welcome page) and Gợi ý hôm nay (welcome page), in the browser.
   The build drew both for the day it ran; here they follow the visitor's own date and state.
   Which phrase and which picks: src/lib/daily.js. Their HTML: src/lib/daily-views.js. */
import { loadPhrases, renderInto, toast, store, onState, currentUser, needLogin } from "./core.js";
import { phraseOn, picksFor, isTopic } from "../lib/daily.js";
import { todayCard, picksHtml, dayLabel, PAST_DAYS } from "../lib/daily-views.js";
import { stats, dayStr } from "../lib/srs.js";

/** Fills in Câu hôm nay and Gợi ý hôm nay on the welcome page. */
export function initDaily() {
  const card = document.getElementById("today");
  let data = null, names = new Map(), back = 0, round = 0, picks = null, savedAtLoad = [];

  // Today's date straight away; the phrase itself once the data is in.
  if (card) {
    const [label, date] = dayLabel(new Date(), 0);
    card.querySelector("[data-td-label]").textContent = label;
    card.querySelector("[data-today-date]").textContent = date;
  }

  const current = () => (card ? card.querySelector("a.hw")?.dataset.hw : null);
  const phrase = () => phraseOn(data.entries, new Date(), back);

  function paintCard() {
    if (!card || !data) return;
    const p = phrase();
    if (!p) return;
    renderInto(card, todayCard(p, { back }));
    paintCardState();
  }
  function paintCardState() {
    const id = current();
    if (!id) return;
    const s = store.state, fav = s.fav.includes(id), rev = !!currentUser() && !!s.review[id];
    const f = card.querySelector("[data-today-fav]"), r = card.querySelector("[data-today-rev]");
    f.setAttribute("aria-pressed", String(fav)); f.querySelector("span").textContent = fav ? "Đã lưu" : "Lưu";
    r.setAttribute("aria-pressed", String(rev)); r.querySelector("span").textContent = rev ? "Đang ôn" : "Ôn tập";
  }

  function paintPicks() {
    const box = document.getElementById("picks");
    if (!box || !data) return;
    if (!picks) {
      const s = store.state;
      // The welcome page shows reviews due in its own "Ôn tập hôm nay" card.
      const due = document.getElementById("me") || !currentUser() ? 0 : stats(Object.keys(s.review), s.review).due;
      picks = picksHtml(picksFor(data.entries, phraseOn(data.entries), { names, saved: savedAtLoad, round }), due);
    }
    renderInto(box, picks);
    paintPickFavs();
  }
  function paintPickFavs() {
    const fav = new Set(store.state.fav);
    document.querySelectorAll("[data-pick-fav]").forEach((b) => {
      const on = fav.has(b.dataset.pickFav);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", (on ? "Bỏ lưu: " : "Lưu: ") + b.closest(".pick").querySelector(".hw").textContent);
    });
  }

  function toggleFav(id) {
    const on = store.state.fav.includes(id);
    store.apply({ t: on ? "fav-" : "fav+", e: id });
    toast(on ? "Đã bỏ khỏi yêu thích" : "Đã lưu vào yêu thích");
  }

  card?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !data) return;
    const d = b.dataset, id = current();
    if (d.tdDay) {
      back = Math.min(PAST_DAYS, Math.max(0, back + Number(d.tdDay)));
      paintCard();
    } else if (d.todayFav != null) {
      toggleFav(id);
    } else if (d.todayRev != null) {
      if (!currentUser()) return needLogin("Ôn tập gắn với tài khoản, để tiến độ là của riêng bạn và theo bạn sang máy khác. Đăng nhập rồi bấm lại nút này nhé.");
      if (store.state.review[id]) return toast("Câu này đã có trong Ôn tập");
      // Box 0, due today: it joins today's review session.
      store.apply({ t: "rev", e: id, b: 0, d: dayStr() });
      toast("Đã thêm vào Ôn tập hôm nay");
    }
  });

  document.addEventListener("click", (e) => {
    const f = e.target.closest("[data-pick-fav]");
    if (f) { e.preventDefault(); return toggleFav(f.dataset.pickFav); }
    if (e.target.closest("[data-picks-shuffle]") && data) {
      round++; picks = null; paintPicks();
      const box = document.getElementById("picks");
      box?.classList.remove("shuffled"); void box?.offsetWidth; box?.classList.add("shuffled");
    }
  });

  onState(() => { paintCardState(); paintPickFavs(); });

  loadPhrases().then((d) => {
    data = d;
    names = new Map(d.categories.filter((c) => isTopic(c.id)).map((c) => [c.id, c.name]));
    savedAtLoad = store.state.fav.slice();
    paintCard();
    paintPicks();
  }).catch(() => {});
}
