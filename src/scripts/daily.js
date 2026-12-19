/* Câu hôm nay (welcome page) and Gợi ý hôm nay (welcome page, Từ điển), in the browser.
   The build drew both for the day it ran; here they follow the visitor's own date and state.
   Which phrase and which picks: src/lib/daily.js. Their HTML: src/lib/daily-views.js.

   Câu hôm nay asks you to guess first: the Vietnamese shows, the English waits behind "Xem cách
   nói". public/boot.js sets the root class td-quiz before the page paints, from two keys:
   hieuy-td-mode ("show" turns guessing off) and hieuy-td-open (the day you last opened it). */
import { loadPhrases, renderInto, toast, store, onState } from "./core.js";
import { phraseOn, picksFor, isTopic } from "../lib/daily.js";
import { todayCard, picksHtml, dayLabel, PAST_DAYS } from "../lib/daily-views.js";
import { stats, dayStr } from "../lib/srs.js";

const MODE = "hieuy-td-mode", OPEN = "hieuy-td-open";
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
// The same day string boot.js builds.
const dayKey = (n = new Date()) => `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`;

/** Returns { repaint } for Từ điển, which puts the picks back after a search is cleared. */
export function initDaily() {
  const root = document.documentElement, card = document.getElementById("today");
  const quiz = () => get(MODE) !== "show";
  let data = null, names = new Map(), back = 0, ex = 0, round = 0, picks = null, savedAtLoad = [];
  const opened = new Set(); // earlier days' phrases you opened during this visit

  // Today's date straight away; the phrase itself once the data is in.
  if (card) {
    const [label, date] = dayLabel(new Date(), 0);
    card.querySelector("[data-td-label]").textContent = label;
    card.querySelector("[data-today-date]").textContent = date;
    if (quiz()) root.classList.add("td-quiz");
    card.classList.toggle("open", get(OPEN) === dayKey());
  }

  const current = () => (card ? card.querySelector("a.hw")?.dataset.hw : null);
  const phrase = () => phraseOn(data.entries, new Date(), back);

  function paintCard() {
    if (!card || !data) return;
    const p = phrase();
    if (!p) return;
    renderInto(card, todayCard(p, { back, ex }));
    card.classList.toggle("open", back === 0 ? get(OPEN) === dayKey() : opened.has(p.id));
    paintCardState();
  }
  function paintCardState() {
    const id = current();
    if (!id) return;
    const s = store.state, fav = s.fav.includes(id), rev = !!s.review[id];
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
      const due = document.getElementById("me") ? 0 : stats(Object.keys(s.review), s.review).due;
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
    if (d.tdReveal != null) {
      if (back === 0) set(OPEN, dayKey()); else opened.add(id);
      card.classList.add("open");
      card.querySelector("a.hw").focus({ preventScroll: true });
    } else if (d.tdMode === "show") {
      set(MODE, "show"); root.classList.remove("td-quiz");
      toast("Câu hôm nay sẽ hiện sẵn cách nói");
    } else if (d.tdMode === "quiz") {
      // Takes effect from tomorrow: today's card stays open.
      set(MODE, "quiz"); set(OPEN, dayKey()); card.classList.add("open"); root.classList.add("td-quiz");
      toast("Từ mai, Câu hôm nay sẽ để bạn đoán trước");
    } else if (d.tdDay) {
      back = Math.min(PAST_DAYS, Math.max(0, back + Number(d.tdDay))); ex = 0;
      paintCard();
    } else if (d.tdEx) {
      const n = phrase().ex.length;
      ex = (ex + Number(d.tdEx) + n) % n;
      paintCard();
    } else if (d.todayFav != null) {
      toggleFav(id);
    } else if (d.todayRev != null) {
      if (store.state.review[id]) return toast("Câu này đã có trong Ôn tập");
      // Box 0, due today: it joins today's review session.
      store.apply({ t: "rev", e: id, b: 0, d: dayStr() });
      toast("Đã thêm vào Ôn tập hôm nay");
    } else if (d.todayCopy != null) {
      const p = phrase();
      (navigator.clipboard ? navigator.clipboard.writeText(`${p.en} — ${p.vi}`) : Promise.reject())
        .then(() => toast("Đã chép câu"), () => toast("Chưa chép được, hãy bôi đen để chép"));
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

  return { repaint: paintPicks };
}
