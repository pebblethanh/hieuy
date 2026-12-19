/* Ôn tập: short lessons instead of flashcards. The start screen picks a deck (everything,
   favourites, a list, a topic, a collection) and shows the next lesson; a lesson runs its
   exercises (src/lib/lesson.js) one at a time with an answer bar, brings missed ones back at the
   end, and feeds each phrase's result into spaced repetition (src/lib/srs.js), which is what
   syncs to the account. Keys: 1–4 answer, Enter checks or continues, Space replays the sound,
   Backspace takes back the last tile, Esc leaves. */
import { store, onState, loadPhrases, renderInto, speak, ask } from "./core.js";
import { grade, stats, dayStr, NEW_PER_DAY } from "../lib/srs.js";
import { empty } from "../lib/views.js";
import { colById } from "../lib/collections.js";
import { PV_CAT } from "../lib/phrasal.js";
import { nextPhrases, practicePhrases, buildLesson, lessonContext, isRight, deckIds, shuffle, rng, LESSON_SIZE } from "../lib/lesson.js";
import { deckHtml, hubHtml, lessonFrame, exerciseHtml, footHtml, endHtml } from "../lib/lesson-views.js";

const NEW_KEY = "hieuy:new-today";
function newToday() {
  try { const v = JSON.parse(localStorage.getItem(NEW_KEY) || "null"); return v && v.d === dayStr() ? v.n : 0; } catch { return 0; }
}
function countNew() {
  try { localStorage.setItem(NEW_KEY, JSON.stringify({ d: dayStr(), n: newToday() + 1 })); } catch { /* ignore */ }
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function init() {
  const root = document.getElementById("review");
  let data;
  try { data = await loadPhrases(); }
  catch { root.innerHTML = empty("Không tải được từ điển. Kiểm tra kết nối mạng rồi tải lại trang."); return; }
  const { entries, byId } = data;
  const topics = (data.categories || []).filter((c) => c.id !== PV_CAT && !colById(c.id));
  const ctx = lessonContext(entries);

  let src = "all";
  try { src = sessionStorage.getItem("hieuy-deck") || "all"; } catch { /* ignore */ }
  // /on-tap?bo=<deck>: Sổ tay's "Ôn danh sách này" (and the summary's "Ôn ngay") pick the deck.
  const bo = new URL(location.href).searchParams.get("bo");
  if (bo) {
    src = bo;
    try { sessionStorage.setItem("hieuy-deck", bo); } catch { /* ignore */ }
    history.replaceState({}, "", "/on-tap");
  }
  const setDeck = (k) => { src = k; try { sessionStorage.setItem("hieuy-deck", k); } catch { /* ignore */ } };

  function sourceIds() {
    const ids = deckIds(src, store.state, entries, byId);
    if (ids) return ids;
    src = "all";
    return entries.map((p) => p.id);
  }

  /* ---------- start screen ---------- */
  let view = "hub";
  function hub() {
    view = "hub";
    document.body.classList.remove("in-lesson");
    const s = store.state, ids = sourceIds(), today = dayStr();
    const st = stats(ids, s.review, today);
    const next = nextPhrases(ids, s.review, today, Math.max(0, NEW_PER_DAY - newToday()));
    const dueN = next.filter((id) => s.review[id]).length;
    renderInto(root, deckHtml(src, s.lists, topics) + hubHtml({ st, next: next.length, dueN, newN: next.length - dueN, practice: st.seen > 0 }));
  }

  /* ---------- a lesson ---------- */
  let L = null; // { items, pos, total, st, right, answered, missed, left, phrases, started, praise }
  function start(mode) {
    const s = store.state, ids = sourceIds(), today = dayStr();
    let pick;
    if (mode === "practice") pick = practicePhrases(shuffle(ids, rng()), s.review);
    else if (mode === "extra") pick = ids.filter((id) => !s.review[id]).slice(0, LESSON_SIZE);
    else pick = nextPhrases(ids, s.review, today, Math.max(0, NEW_PER_DAY - newToday()));
    if (!pick.length) pick = practicePhrases(ids, s.review);
    if (!pick.length) return hub();
    const phrases = pick.map((id) => byId.get(id)).filter(Boolean);
    const items = buildLesson(phrases, ctx, { fresh: (id) => !s.review[id] });
    // how many graded exercises each phrase still has in the main run; at 0 its result is saved
    const left = new Map(phrases.map((p) => [p.id, 0]));
    items.forEach((x) => (x.es || (x.kind === "learn" ? [] : [x.e])).forEach((id) => left.set(id, left.get(id) + 1)));
    L = { items, main: items.length, pos: 0, st: fresh(), right: 0, answered: 0, missed: new Set(), left, phrases, started: Date.now(), praise: Math.floor(Math.random() * 5) };
    view = "lesson";
    document.body.classList.add("in-lesson");
    scrollTo({ top: 0 });
    show(true);
  }
  const fresh = () => ({ phase: "ask", given: null, placed: [], matched: new Set(), pick: null, bad: null, ok: false, miss: new Set() });
  const cur = () => L.items[L.pos];

  function show(entering = false) {
    const ex = cur();
    renderInto(root, lessonFrame(Math.min(L.pos, L.items.length), L.items.length, exerciseHtml(ex, L.st), footHtml(ex, L.st, L.praise)));
    if (entering && !calm()) root.querySelector(".ls-body")?.classList.add("in");
    if (entering && ex.kind === "listen") {
      const big = root.querySelector(".ls-big");
      setTimeout(() => speak(ex.say, big), 250);
    }
    if (entering) (root.querySelector(".ls-opt, .tile, .mt, [data-next]") || root.querySelector(".ls-x"))?.focus({ preventScroll: true });
  }
  /** Repaint only the exercise and its bar (keeps the progress bar's animation). */
  function repaint(focusSel) {
    const ex = cur();
    renderInto(root.querySelector("#ls-body"), exerciseHtml(ex, L.st));
    renderInto(root.querySelector("#ls-foot"), footHtml(ex, L.st, L.praise));
    if (focusSel) root.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  /** Record an answer to the current exercise. `missIds`: the phrases it counts against. */
  function settle(ok, missIds) {
    const ex = cur();
    L.st.phase = "fb"; L.st.ok = ok;
    const inMain = L.pos < L.main;
    if (ex.kind !== "learn") {
      L.answered++;
      if (ok) L.right++;
      if (inMain) {
        missIds.forEach((id) => L.missed.add(id));
        (ex.es || [ex.e]).forEach((id) => {
          L.left.set(id, L.left.get(id) - 1);
          if (L.left.get(id) === 0) save(id);
        });
      }
      // missed: ask it again at the end (a match round is not repeated; its phrases come back in the recall round)
      if (!ok && ex.kind !== "match" && !ex.again) L.items.push({ ...ex, again: true, options: ex.options && shuffle(ex.options, rng()), tiles: ex.tiles && shuffle(ex.tiles, rng()) });
      if (ok) L.praise++;
    }
    repaint("[data-next]");
    // hear the right answer, whether it was yours or not (a listen exercise has its own big button)
    if (ex.say && ex.kind !== "listen" && ex.kind !== "match") speak(ex.say, null);
  }
  /** A phrase's lesson result goes into spaced repetition once its last main exercise is done. */
  function save(id) {
    const r = store.state.review[id];
    if (!r) countNew();
    const next = grade(r, !L.missed.has(id));
    store.apply({ t: "rev", e: id, b: next.b, d: next.d });
  }

  function next() {
    L.pos++;
    if (L.pos >= L.items.length) return end();
    L.st = fresh();
    show(true);
  }
  function end() {
    view = "end";
    document.body.classList.remove("in-lesson");
    const secs = Math.round((Date.now() - L.started) / 1000);
    renderInto(root, endHtml({ right: L.right, total: L.answered, secs, phrases: L.phrases, missed: L.missed }));
    root.querySelector(".ls-end [data-start]")?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }
  async function quit() {
    if (L && L.answered && L.pos < L.items.length &&
      !(await ask({ title: "Thoát bài học?", body: "Kết quả các câu đã làm xong vẫn được lưu.", ok: "Thoát", cancel: "Học tiếp" }))) return;
    L = null;
    hub();
  }

  /* ---------- answering ---------- */
  function choose(i) {
    const ex = cur();
    if (L.st.phase !== "ask" || !ex.options || ex.kind === "build") return;
    const given = ex.options[i];
    if (given == null) return;
    L.st.given = given;
    settle(isRight(ex, given), isRight(ex, given) ? [] : [ex.e]);
  }
  function check() {
    const ex = cur();
    if (L.st.phase !== "ask" || ex.kind !== "build" || !L.st.placed.length) return;
    const ok = isRight(ex, L.st.placed.map((i) => ex.tiles[i]));
    settle(ok, ok ? [] : [ex.e]);
  }
  function skip() {
    const ex = cur();
    if (L.st.phase !== "ask") return;
    L.st.given = null;
    settle(false, [ex.e]);
  }
  function matchTap(side, id) {
    const ex = cur(), st = L.st;
    if (st.phase !== "ask" || st.matched.has(id)) return;
    st.bad = null;
    if (!st.pick || st.pick.side === side) { st.pick = { side, e: id }; return repaint(`[data-mt="${side}"][data-e="${CSS.escape(id)}"]`); }
    const other = st.pick;
    st.pick = null;
    if (other.e === id) {
      st.matched.add(id);
      if (st.matched.size === ex.left.length) return settle(st.miss.size === 0, [...st.miss]);
      const nextBtn = root.querySelector(`.mt:not(.done):not([data-e="${CSS.escape(id)}"])`);
      return repaint(nextBtn ? `[data-mt="l"]:not(.done):not([data-e="${CSS.escape(id)}"])` : null);
    }
    // a wrong pair counts against both phrases
    st.miss.add(id); st.miss.add(other.e);
    st.bad = { [side]: id, [other.side]: other.e };
    repaint();
    setTimeout(() => { if (L && L.st === st && st.bad) { st.bad = null; repaint(); } }, 600);
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.ds) { setDeck(d.ds); return hub(); }
    if (d.start) return start(d.start);
    if (d.home != null) { L = null; return hub(); }
    if (!L || view !== "lesson") return;
    if (d.quit != null) return quit();
    if (d.next != null) return next();
    if (d.opt != null) return choose(Number(d.opt));
    if (d.check != null) return check();
    if (d.skip != null) return skip();
    if (d.place != null) { if (L.st.phase === "ask" && !L.st.placed.includes(+d.place)) { L.st.placed.push(+d.place); repaint(".ls-bank .tile:not(.used)"); } return; }
    if (d.unplace != null) { if (L.st.phase === "ask") { L.st.placed = L.st.placed.filter((i) => i !== +d.unplace); repaint(`[data-place="${d.unplace}"]`); } return; }
    if (d.mt) return matchTap(d.mt, d.e);
  });
  root.addEventListener("change", (e) => {
    if (e.target.dataset.dsel != null && e.target.value) { setDeck(e.target.value); hub(); root.querySelector("[data-dsel]")?.focus(); }
  });

  document.addEventListener("keydown", (e) => {
    if (view !== "lesson" || !L || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const ex = cur(), st = L.st;
    if (e.key === "Escape") { e.preventDefault(); return quit(); }
    if (st.phase === "fb" || ex.kind === "learn") {
      if (e.key === "Enter" || (e.key === " " && !e.target.closest("button"))) { e.preventDefault(); next(); }
      return;
    }
    if (/^[1-9]$/.test(e.key) && ex.options && ex.kind !== "build") { e.preventDefault(); return choose(Number(e.key) - 1); }
    if (ex.kind === "build") {
      if (e.key === "Enter" && !e.target.closest(".tile")) { e.preventDefault(); return check(); }
      if (e.key === "Backspace" && st.placed.length) { e.preventDefault(); st.placed.pop(); return repaint(".ls-bank .tile:not(.used)"); }
    }
    if (e.key === " " && ex.kind === "listen" && !e.target.closest("button")) { e.preventDefault(); speak(ex.say, root.querySelector(".ls-big")); }
  });

  // Lists can change in another tab or after sync: keep the start screen current, never a lesson.
  onState(() => { if (view === "hub") hub(); });
  hub();
}
