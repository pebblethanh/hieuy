/* Ôn tập: short lessons instead of flashcards. The start screen picks a deck (everything,
   favourites, a list, a topic, a collection) and shows the next lesson; a lesson runs its
   exercises (src/lib/lesson.js) one at a time with an answer bar, brings missed ones back at the
   end, and feeds each phrase's result into spaced repetition (src/lib/srs.js), which is what
   syncs to the account. XP, the daily goal and the streak (src/lib/progress.js) belong to the
   account too. Ôn tập needs sign-in: signed out, the page offers Google sign-in and one trial
   lesson that saves nothing. Keys: 1–4 answer, Enter checks or continues, Space replays the sound,
   Backspace takes back the last tile, Esc leaves. */
import { store, onState, onAuth, currentUser, signIn, loadPhrases, renderInto, speak, ask, toast } from "./core.js";
import { grade, stats, dayStr, NEW_PER_DAY } from "../lib/srs.js";
import { empty } from "../lib/views.js";
import { colById, COLLECTIONS } from "../lib/collections.js";
import { PV_CAT } from "../lib/phrasal.js";
import { nextPhrases, practicePhrases, buildLesson, lessonContext, isRight, typedMatch, deckIds, shuffle, rng, LESSON_SIZE } from "../lib/lesson.js";
import { deckHtml, hubHtml, todayHtml, pathHtml, lessonFrame, exerciseHtml, footHtml, endHtml, gateHtml } from "../lib/lesson-views.js";
import { load as loadProgress, save as saveProgress, addXp, lessonXp, streak, atRisk, week, setting, GOALS } from "../lib/progress.js";
import { sfx, setSound } from "./sfx.js";
import { canSpeak, hear } from "./mic.js";
import { syncProgress } from "./progress-sync.js";

// new phrases started today, per account (removed on sign-out with the rest)
const uidNow = () => currentUser()?.id || null;
const newKey = () => `hieuy:new-today:${uidNow()}`;
function newToday() {
  try { const v = JSON.parse(localStorage.getItem(newKey()) || "null"); return v && v.d === dayStr() ? v.n : 0; } catch { return 0; }
}
function countNew() {
  try { localStorage.setItem(newKey(), JSON.stringify({ d: dayStr(), n: newToday() + 1 })); } catch { /* ignore */ }
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function init() {
  const root = document.getElementById("review");
  let data;
  try { data = await loadPhrases(); }
  catch { root.innerHTML = empty("Không tải được từ điển. Kiểm tra kết nối mạng rồi tải lại trang."); return; }
  const { entries, byId } = data;
  const ctx = lessonContext(entries);
  // the path: every topic in order (phrases.json lists only topics), then phrasal verbs, then the collections
  const units = [
    ...(data.categories || []).filter((c) => c.id !== PV_CAT && !colById(c.id)).map((c) => ({ key: `t:${c.id}`, name: c.name, group: "topic" })),
    { key: "pv", name: "Cụm động từ", group: "pv" },
    ...COLLECTIONS.map((c) => ({ key: `c:${c.id}`, name: c.name, group: "col" })),
  ].map((u) => ({ ...u, ids: deckIds(u.key, store.state, entries, byId) || [] })).filter((u) => u.ids.length);
  let prog = loadProgress(uidNow());
  setSound(prog.sound);
  let who; // the signed-in user, null when signed out, undefined until known
  let menuOpen = false, pathAll = false, setOpen = false;

  let src = "all";
  try { src = sessionStorage.getItem("hieuy-deck") || "all"; } catch { /* ignore */ }
  // /on-tap?bo=<deck>: Sổ tay's "Ôn danh sách này" (and the summary's "Ôn ngay") pick the deck.
  const bo = new URL(location.href).searchParams.get("bo");
  if (bo) {
    src = bo;
    try { sessionStorage.setItem("hieuy-deck", bo); } catch { /* ignore */ }
    history.replaceState({}, "", "/on-tap");
  }
  const setDeck = (k) => { src = k; menuOpen = false; try { sessionStorage.setItem("hieuy-deck", k); } catch { /* ignore */ } };
  function deckName() {
    if (src === "fav") return "Yêu thích";
    const l = store.state.lists.find((x) => x.id === src);
    if (l) return l.name;
    const u = units.find((x) => x.key === src);
    return u ? u.name : "Tất cả";
  }
  /** Seen phrases last answered wrong or only just recovered (box 0–1), weakest first. */
  const weakIds = (ids, review) => ids.filter((id) => review[id] && review[id].b <= 1).sort((a, b) => review[a].b - review[b].b || (review[a].d < review[b].d ? -1 : 1));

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
    if (who === undefined) return; // the loading placeholder stays until sign-in is known
    if (!who) { menuOpen = false; return renderInto(root, gateHtml()); }
    const s = store.state, ids = sourceIds(), today = dayStr();
    const st = stats(ids, s.review, today);
    const next = nextPhrases(ids, s.review, today, Math.max(0, NEW_PER_DAY - newToday()));
    const dueN = next.filter((id) => s.review[id]).length;
    const t = { xp: prog.days[today] || 0, goal: prog.goal, streak: streak(prog, today), best: prog.best, risk: atRisk(prog, today), week: week(prog, today), sound: prog.sound, goals: GOALS, setOpen, canSpeak: canSpeak(), speak: prog.speak };
    const path = units.map((u) => { const x = stats(u.ids, s.review, today); return { key: u.key, name: u.name, total: x.total, seen: x.seen, learned: x.learned }; });
    renderInto(root, deckHtml(src, s.lists, units, menuOpen) +
      `<div class="rv-home"><div class="rv-main">${hubHtml({ st, next: next.length, dueN, newN: next.length - dueN, practice: st.seen > 0, deck: deckName(), due: st.due, weak: weakIds(ids, s.review).length, mood: t.xp ? "happy" : "wave" })}
      ${pathHtml(path, src, pathAll)}</div>${todayHtml(t)}</div>`);
  }

  /* ---------- a lesson ---------- */
  let L = null; // { items, pos, total, st, right, answered, missed, left, phrases, started, praise }
  function start(mode) {
    if (mode === "trial") return startTrial();
    if (!who) return hub();
    const s = store.state, ids = sourceIds(), today = dayStr();
    let pick;
    if (mode === "practice") pick = practicePhrases(shuffle(ids, rng()), s.review);
    else if (mode === "due") pick = nextPhrases(ids, s.review, today, 0);
    else if (mode === "weak") pick = weakIds(ids, s.review).slice(0, LESSON_SIZE);
    else if (mode === "extra") pick = ids.filter((id) => !s.review[id]).slice(0, LESSON_SIZE);
    else pick = nextPhrases(ids, s.review, today, Math.max(0, NEW_PER_DAY - newToday()));
    if (!pick.length) pick = practicePhrases(ids, s.review);
    if (!pick.length) return hub();
    run(pick, { fresh: (id) => !s.review[id], box: (id) => (s.review[id] ? s.review[id].b : -1), speak: prog.speak && canSpeak() });
  }
  /** Signed out: one lesson of everyday phrases, all of them new, saving nothing. */
  function startTrial() {
    const first = units[0] ? units[0].ids : entries.map((p) => p.id);
    run(shuffle(first, rng()).slice(0, LESSON_SIZE), { fresh: () => true }, true);
  }
  function run(pick, opts, trial = false) {
    const phrases = pick.map((id) => byId.get(id)).filter(Boolean);
    const items = buildLesson(phrases, ctx, opts);
    // how many graded exercises each phrase still has in the main run; at 0 its result is saved
    const left = new Map(phrases.map((p) => [p.id, 0]));
    // the "Câu mới" card and Nói thử are not graded
    items.forEach((x) => (x.es || (x.kind === "learn" || x.extra ? [] : [x.e])).forEach((id) => left.set(id, left.get(id) + 1)));
    L = { trial, items, main: items.length, pos: 0, st: fresh(), right: 0, answered: 0, missed: new Set(), left, phrases, started: Date.now(), praise: Math.floor(Math.random() * 5), combo: 0, cleanMatch: 0 };
    view = "lesson";
    document.body.classList.add("in-lesson");
    scrollTo({ top: 0 });
    show(true);
  }
  const fresh = () => ({ phase: "ask", given: null, placed: [], matched: new Set(), pick: null, bad: null, ok: false, miss: new Set() });
  const cur = () => L.items[L.pos];

  function show(entering = false) {
    const ex = cur();
    renderInto(root, lessonFrame(Math.min(L.pos, L.items.length), L.items.length, exerciseHtml(ex, L.st), footHtml(ex, L.st, L.praise, L.combo)));
    if (entering && !calm()) root.querySelector(".ls-body")?.classList.add("in");
    if (entering && (ex.kind === "listen" || ex.kind === "dictate")) {
      const big = root.querySelector(".ls-big");
      setTimeout(() => speak(ex.say, big), 250);
    }
    if (entering) (root.querySelector("#ls-type, .ls-opt, .tile, .mt, [data-mic], [data-next]") || root.querySelector(".ls-x"))?.focus({ preventScroll: true });
  }
  /** Repaint only the exercise and its bar (keeps the progress bar's animation). */
  function repaint(focusSel) {
    const ex = cur();
    renderInto(root.querySelector("#ls-body"), exerciseHtml(ex, L.st));
    renderInto(root.querySelector("#ls-foot"), footHtml(ex, L.st, L.praise, L.combo));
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
      if (inMain && !ex.extra) {
        missIds.forEach((id) => L.missed.add(id));
        (ex.es || [ex.e]).forEach((id) => {
          L.left.set(id, L.left.get(id) - 1);
          if (L.left.get(id) === 0) save(id);
        });
      }
      // missed: ask it again at the end (a match round is not repeated; its phrases come back in the recall round)
      if (!ok && ex.kind !== "match" && !ex.extra && !ex.again) L.items.push({ ...ex, again: true, options: ex.options && shuffle(ex.options, rng()), tiles: ex.tiles && shuffle(ex.tiles, rng()) });
      if (ok) L.praise++;
      L.combo = ok ? L.combo + 1 : 0;
      if (ok && ex.kind === "match") L.cleanMatch++;
      sfx(ok ? "right" : "wrong");
    }
    repaint("[data-next]");
    // hear the right answer, whether it was yours or not (a listen exercise has its own big button),
    // after the chime
    if (ex.say && ex.kind !== "listen" && ex.kind !== "match") setTimeout(() => speak(ex.say, null), prog.sound ? 380 : 0);
  }
  /** A phrase's lesson result goes into spaced repetition once its last main exercise is done. */
  function save(id) {
    if (L.trial) return; // a trial lesson keeps nothing
    const r = store.state.review[id];
    if (!r) countNew();
    const next = grade(r, !L.missed.has(id));
    store.apply({ t: "rev", e: id, b: next.b, d: next.d });
  }

  function next() {
    stopHear?.();
    L.pos++;
    if (L.pos >= L.items.length) return end();
    L.st = fresh();
    show(true);
  }
  function end() {
    view = "end";
    document.body.classList.remove("in-lesson");
    const secs = Math.round((Date.now() - L.started) / 1000);
    if (L.trial) {
      sfx("done");
      renderInto(root, endHtml({ right: L.right, total: L.answered, secs, phrases: L.phrases, missed: L.missed, trial: true }));
      root.querySelector(".ls-end [data-login]")?.focus({ preventScroll: true });
      return scrollTo({ top: 0 });
    }
    const got = lessonXp({ right: L.right, cleanMatch: L.cleanMatch, perfect: L.missed.size === 0 });
    prog = loadProgress(uidNow()); // another tab may have added XP meanwhile
    const r = addXp(prog, got);
    prog = r.p;
    saveProgress(prog, uidNow());
    sfx(r.goalHit ? "goal" : "done");
    const xp = { got, today: r.today, goal: prog.goal, streak: r.streak, streakUp: r.streakUp, goalHit: r.goalHit };
    renderInto(root, endHtml({ right: L.right, total: L.answered, secs, phrases: L.phrases, missed: L.missed, xp }));
    synced();
    root.querySelector(".ls-end [data-start]")?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }
  async function quit() {
    if (L && L.answered && L.pos < L.items.length &&
      !(await ask({ title: "Thoát bài học?", body: "Kết quả các câu đã làm xong vẫn được lưu.", ok: "Thoát", cancel: "Học tiếp" }))) return;
    stopHear?.();
    L = null;
    hub();
  }

  /* ---------- answering ---------- */
  function choose(i) {
    const ex = cur();
    if (L.st.phase !== "ask" || !ex.options) return;
    const given = ex.options[i];
    if (given == null) return;
    L.st.given = given;
    settle(isRight(ex, given), isRight(ex, given) ? [] : [ex.e]);
  }
  function check() {
    const ex = cur();
    if (L.st.phase !== "ask" || !L.st.placed.length) return;
    if (ex.kind !== "build" && !(ex.kind === "order" && L.st.placed.length === ex.tiles.length)) return;
    const ok = isRight(ex, L.st.placed.map((i) => ex.tiles[i]));
    settle(ok, ok ? [] : [ex.e]);
  }
  function checkTyped() {
    const ex = cur(), input = root.querySelector("#ls-type");
    if (L.st.phase !== "ask" || ex.kind !== "dictate" || !input || !input.value.trim()) return input?.focus();
    const m = typedMatch(input.value, ex.answer);
    L.st.given = input.value.trim();
    L.st.close = m.ok && !m.exact;
    settle(m.ok, m.ok ? [] : [ex.e]);
  }
  /* Nói thử: listen once, then compare every guess the recogniser made with the answer. */
  let stopHear = null;
  function listen() {
    const ex = cur(), st = L.st;
    if (st.phase !== "ask" || ex.kind !== "speak") return;
    if (st.listening) { stopHear?.(); return; }
    st.listening = true; st.heard = "";
    repaint("[data-mic]");
    stopHear = hear({
      onResult: (guesses) => {
        if (!L || L.st !== st) return;
        st.listening = false;
        const hit = guesses.find((g) => typedMatch(g, ex.answer).ok);
        st.heard = hit || guesses[0] || "";
        settle(!!hit, []);
      },
      onError: (err) => {
        if (!L || L.st !== st) return;
        st.listening = false;
        if (err === "not-allowed" || err === "service-not-allowed") {
          toast("Trình duyệt đang chặn micro. Bấm biểu tượng ổ khóa cạnh địa chỉ web, cho phép Micro, rồi thử lại ở bài sau. Lần này bỏ qua bài nói.");
          return noSpeak();
        }
        st.heard = "";
        repaint("[data-mic]");
        if (err === "no-speech") toast("Chưa nghe thấy gì. Bấm micro rồi nói lại nhé.");
        else if (err !== "aborted") toast("Không nhận dạng được giọng nói lúc này.");
      },
    });
  }
  /** Nói thử on or off. Turning it on says first where the voice goes. */
  async function toggleSpeak() {
    if (!prog.speak && !(await ask({
      title: "Bật luyện nói?",
      body: "Cuối mỗi bài sẽ có một câu để bạn nói thử. Để chuyển giọng nói thành chữ, trình duyệt gửi đoạn ghi âm tới dịch vụ nhận dạng của nó (với Chrome là Google). HieuRoi không ghi lại hay lưu giọng nói của bạn. Bạn tắt lúc nào cũng được.",
      ok: "Bật luyện nói", cancel: "Để sau", mood: "happy",
    }))) return;
    prog = { ...loadProgress(uidNow()), speak: !prog.speak };
    saveProgress(prog, uidNow());
    hub();
    root.querySelector("[data-speak-set]")?.focus();
  }
  /** Skip Nói thử without it counting. */
  function noSpeak() {
    stopHear?.();
    if (cur().kind === "speak") next();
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
    if (d.ds) { setDeck(d.ds); hub(); return root.querySelector(".rv-go, [data-start]")?.focus({ preventScroll: true }); }
    if (d.menu != null) { menuOpen = !menuOpen; hub(); return root.querySelector(menuOpen ? '#rv-menu [aria-pressed="true"], #rv-menu .bk-chip' : "[data-menu]")?.focus(); }
    if (d.unit) { setDeck(d.unit); return start("lesson"); }
    if (d.pathAll != null) { const n = root.querySelectorAll(".units .unit").length; pathAll = true; hub(); return root.querySelectorAll(".units .unit")[n]?.querySelector("button")?.focus(); }
    if (d.goal) { prog = setting(loadProgress(uidNow()), { goal: Number(d.goal) }); saveProgress(prog, uidNow()); synced(); return hub(); }
    if (d.sound != null) { prog = setting(loadProgress(uidNow()), { sound: !prog.sound }); saveProgress(prog, uidNow()); setSound(prog.sound); synced(); hub(); if (prog.sound) sfx("right"); return root.querySelector("[data-sound]")?.focus(); }
    if (d.speakSet != null) return toggleSpeak();
    if (d.login != null) return signIn();
    if (d.start) return start(d.start);
    if (d.home != null) { L = null; hub(); return scrollTo({ top: 0 }); }
    if (!L || view !== "lesson") return;
    if (d.quit != null) return quit();
    if (d.next != null) return next();
    if (d.opt != null) return choose(Number(d.opt));
    if (d.check != null) return cur().kind === "dictate" ? checkTyped() : check();
    if (d.mic != null) return listen();
    if (d.nospeak != null) return noSpeak();
    if (d.skip != null) return skip();
    if (d.place != null) { if (L.st.phase === "ask" && !L.st.placed.includes(+d.place)) { L.st.placed.push(+d.place); repaint(".ls-bank .tile:not(.used)"); } return; }
    if (d.unplace != null) { if (L.st.phase === "ask") { L.st.placed = L.st.placed.filter((i) => i !== +d.unplace); repaint(`[data-place="${d.unplace}"]`); } return; }
    if (d.mt) return matchTap(d.mt, d.e);
  });
  root.addEventListener("toggle", (e) => { if (e.target.matches?.(".rv-set")) setOpen = e.target.open; }, true);
  // the topic panel closes on Esc or a click elsewhere
  document.addEventListener("click", (e) => {
    if (menuOpen && view === "hub" && !e.target.closest("#rv-menu, [data-menu]")) { menuOpen = false; hub(); }
  });

  document.addEventListener("keydown", (e) => {
    if (view === "hub" && menuOpen && e.key === "Escape") { menuOpen = false; hub(); return root.querySelector("[data-menu]")?.focus(); }
    if (view !== "lesson" || !L || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    const ex = cur(), st = L.st;
    if (e.key === "Escape") { e.preventDefault(); return quit(); }
    if (st.phase === "fb" || ex.kind === "learn") {
      if (e.key === "Enter" || (e.key === " " && !e.target.closest("button"))) { e.preventDefault(); next(); }
      return;
    }
    if (/^[1-9]$/.test(e.key) && ex.options && ex.kind !== "build") { e.preventDefault(); return choose(Number(e.key) - 1); }
    if (ex.kind === "dictate") {
      if (e.key === "Enter") { e.preventDefault(); return checkTyped(); }
      if (e.key === " " && !e.target.closest("input, button")) { e.preventDefault(); speak(ex.say, root.querySelector(".ls-big")); }
      return;
    }
    if (ex.kind === "build" || ex.kind === "order") {
      if (e.key === "Enter" && !e.target.closest(".tile")) { e.preventDefault(); return check(); }
      if (e.key === "Backspace" && st.placed.length) { e.preventDefault(); st.placed.pop(); return repaint(".ls-bank .tile:not(.used)"); }
    }
    if (e.key === " " && ex.kind === "listen" && !e.target.closest("button")) { e.preventDefault(); speak(ex.say, root.querySelector(".ls-big")); }
  });

  // Lists can change in another tab or after sync: keep the start screen current, never a lesson.
  onState(() => { if (view === "hub") hub(); });
  // signed in: XP and streak follow the account (once the learning_stats table exists)
  function synced() {
    syncProgress().then((p) => { if (p) { prog = p; setSound(prog.sound); if (view === "hub") hub(); } });
  }
  onAuth((u) => {
    const was = who;
    who = u;
    prog = loadProgress(u ? u.id : null);
    setSound(prog.sound);
    // signed out in another tab, or a different account: a running lesson (not a trial) ends
    if (L && !L.trial && (!u || (was && was.id !== u.id))) L = null;
    if (view !== "lesson" || !L) hub();
    if (u) synced();
  });
  // this device's old progress was just added to the account
  addEventListener("hieuy-progress", () => { prog = loadProgress(uidNow()); if (view === "hub") hub(); synced(); });
  hub();
}
