/* Welcome page and Từ điển page.
   - Từ điển: live search; the query is kept in the address bar as ?q=.
   - Both: today's phrase and suggestions follow the visitor's date, not the build date. */
import { loadPhrases, renderInto, markSaved, toast, store, onState, onAuth, currentUser } from "./core.js";
import { isEmpty } from "../lib/store.js";
import { stats } from "../lib/srs.js";
import { SCENES, DEFAULT_SCENE, SCENE_KEY, sceneById } from "../lib/scenes/meta.js";
import { searchPlus } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { topicIcon } from "../lib/icons.js";
import { row, empty, entryUrl, todayIdx, suggestions, paginate, pager, hwHtml, hitRow, bestCard, kindOf, KINDS } from "../lib/views.js";
import { addRecent } from "../lib/recent.js";
import { attachSuggest, colMatches } from "./suggest.js";

function colShortcuts(query) {
  const tiles = colMatches(query);
  if (!tiles.length) return "";
  return `<ul class="colhits" aria-label="Bộ sưu tập">${tiles.map((t) =>
    `<li><a class="colhit" href="${t.href}"><span class="st-ic">${topicIcon(t.icon, 20)}</span><span><span class="ch-k">Bộ sưu tập</span><span class="ch-nm">${esc(t.name)}</span><span class="ch-en" lang="en">${esc(t.en)}</span></span><span class="ch-go" aria-hidden="true">→</span></a></li>`).join("")}</ul>`;
}

export function init() {
  const d = new Date();
  document.querySelectorAll("[data-today-date]").forEach((el) => (el.textContent = ` · ${d.getDate()}/${d.getMonth() + 1}`));

  const results = document.getElementById("results");
  let browseHtml = results ? results.innerHTML : "";
  let q = "", page = 1;
  const input = document.getElementById("q");
  if (input && results) initSearch();
  if (document.getElementById("hq")) initWelcome();

  function initSearch() {
    let urlTimer = null, kind = "all";
    /* The results: a "did you mean" line when a typo was fixed, tabs by kind, the best match as a
       card, then the rest; with nothing found, near misses and a way to note the phrase down. */
    function paint() {
      const query = q.trim();
      if (!query) { renderInto(results, browseHtml); markSaved(results); return; }
      loadPhrases().then(({ entries }) => {
        if (q.trim() !== query) return;
        const r = searchPlus(entries, query);
        const add = `/so-tay?add=${encodeURIComponent(query)}`;
        const counts = { all: r.hits.length, cau: 0, pv: 0, bst: 0 };
        r.hits.forEach((p) => counts[kindOf(p)]++);
        if (kind !== "all" && !counts[kind]) kind = "all";
        const list = kind === "all" ? r.hits : r.hits.filter((p) => kindOf(p) === kind);
        // A clear winner gets the big card, on the first page of "Tất cả".
        const best = kind === "all" && page === 1 && r.scores[0] >= 62 && (r.scores.length < 2 || r.scores[0] > r.scores[1] || r.scores[0] >= 94) ? r.hits[0] : null;
        const rest = best ? list.slice(1) : list;
        const pg = paginate(rest.length, page);
        const href = (n) => { const u = new URL(location.href); u.searchParams.set("q", query); if (n > 1) u.searchParams.set("trang", n); else u.searchParams.delete("trang"); return u.pathname + u.search; };
        const cols = colShortcuts(query);
        const fixed = r.fixed ? `<p class="fixed">Không có “${esc(query)}”. Đang hiện kết quả cho <a href="/tu-dien?q=${encodeURIComponent(r.fixed)}" data-fix="${esc(r.fixed)}">“${esc(r.fixed)}”</a>.</p>` : "";
        const shown = Object.values(counts).slice(1).filter(Boolean).length;
        const tabs = shown > 1 ? `<div class="rtabs" role="group" aria-label="Lọc kết quả">${KINDS.filter(([k]) => counts[k]).map(([k, label]) =>
          `<button type="button" class="rtab" data-kind="${k}" aria-pressed="${k === kind}">${label}<span>${counts[k]}</span></button>`).join("")}</div>` : "";
        let body;
        if (r.hits.length) {
          body = (best ? bestCard(best, r.words) : "") +
            (rest.length ? `<div class="rows">${rest.slice(pg.start, pg.end).map((p) => hitRow(p, r.words)).join("")}</div>${pager(pg.cur, pg.pages, href)}` : "");
        } else if (r.near.length) {
          body = `<p class="near-h">Chưa có câu nào khớp đủ “${esc(query)}”. Gần giống:</p><div class="rows">${r.near.map((p) => hitRow(p, r.words)).join("")}</div>` +
            `<p class="near-add">Vẫn chưa đúng ý? <a href="${esc(add)}">Ghi “${esc(query)}” vào Sổ tay</a> để nhớ tìm cách nói sau.</p>`;
        } else if (!cols) {
          body = empty(`Chưa có mục này trong từ điển. Thử gõ ngắn hơn, hoặc <a href="${esc(add)}">ghi “${esc(query)}” vào Sổ tay</a> để nhớ tìm cách nói sau.`);
        } else body = "";
        const title = r.hits.length ? `${r.hits.length} kết quả cho “${esc(r.fixed || query)}”` : `Kết quả cho “${esc(query)}”`;
        renderInto(results, `<section class="sec"><div class="sec-h"><h2>${title}</h2></div>${fixed}${cols}${tabs}${body}</section>`);
        markSaved(results);
        paintBestFav();
      }).catch(() => toast("Không tải được từ điển. Kiểm tra kết nối mạng"));
    }
    function paintBestFav() {
      const b = results.querySelector("[data-best-fav]");
      if (!b) return;
      const on = store.state.fav.includes(b.dataset.bestFav);
      b.setAttribute("aria-pressed", String(on));
      b.querySelector("span").textContent = on ? "Đã lưu" : "Lưu";
    }
    onState(paintBestFav);
    function setQuery(v, { push = false, fromUrl = false, pg = 1 } = {}) {
      if (v.trim() !== q.trim()) kind = "all";
      q = v; page = pg;
      if (input.value !== v) input.value = v;
      paint();
      if (fromUrl) return;
      clearTimeout(urlTimer);
      const write = () => {
        const u = new URL(location.href);
        if (q.trim()) u.searchParams.set("q", q.trim()); else u.searchParams.delete("q");
        if (page > 1 && q.trim()) u.searchParams.set("trang", page); else u.searchParams.delete("trang");
        if (u.href !== location.href) history[push ? "pushState" : "replaceState"]({}, "", u);
      };
      if (push) write(); else urlTimer = setTimeout(write, 400);
    }
    input.addEventListener("input", () => setQuery(input.value));
    input.addEventListener("focus", () => loadPhrases().catch(() => {}), { once: true });
    input.form.addEventListener("submit", (e) => { e.preventDefault(); setQuery(input.value, { push: true }); if (input.value.trim()) addRecent(input.value.trim()); input.blur(); });
    document.querySelector(".try")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-q]");
      if (b) setQuery(b.dataset.q, { push: true });
    });
    results.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-kind]");
      if (tab) { kind = tab.dataset.kind; page = 1; paint(); return; }
      const fav = e.target.closest("[data-best-fav]");
      if (fav) {
        const id = fav.dataset.bestFav, on = store.state.fav.includes(id);
        store.apply({ t: on ? "fav-" : "fav+", e: id });
        toast(on ? "Đã bỏ khỏi yêu thích" : "Đã lưu vào yêu thích");
        return;
      }
      const fix = e.target.closest("[data-fix]");
      if (fix && !e.metaKey && !e.ctrlKey) { e.preventDefault(); setQuery(fix.dataset.fix, { push: true }); return; }
      // Opening a result: remember the search.
      if (e.target.closest("a[data-hw]") && q.trim()) addRecent(q.trim());
    });
    // Page links in the results: change page without reloading, then bring the list into view.
    results.addEventListener("click", (e) => {
      const a = e.target.closest(".pg a[href]");
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      setQuery(q, { push: true, pg: Number(new URL(a.href).searchParams.get("trang")) || 1 });
      // Room for the sticky header, whatever its height on this screen.
      const top = results.getBoundingClientRect().top + scrollY - (document.querySelector(".site-h")?.offsetHeight || 0) - 12;
      scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    const fromUrl = () => { const sp = new URL(location.href).searchParams; return [sp.get("q") || "", { fromUrl: true, pg: Number(sp.get("trang")) || 1 }]; };
    addEventListener("popstate", () => setQuery(...fromUrl()));
    const initial = new URL(location.href).searchParams.get("q");
    if (initial) setQuery(...fromUrl());
    else if (new URL(location.href).searchParams.has("focus")) input.focus();
  }

  // The page was built on some earlier day; show today's phrase and suggestions for today.
  loadPhrases().then(({ entries, categories }) => {
    // Today's phrase is a topic sentence, never a bare phrasal verb or a collection item (the
    // build picks the same way). phrases.json lists only the topics as categories.
    const topics = new Set(categories.map((c) => c.id));
    const phrases = entries.filter((x) => topics.has(x.c));
    const p = phrases[todayIdx(phrases.length)];
    const card = document.getElementById("today");
    const link = card && card.querySelector("a.hw");
    if (link && link.dataset.hw !== p.id) {
      link.href = entryUrl(p); link.dataset.hw = p.id; link.dataset.hwid = p.id; link.textContent = p.en;
      paintTodayFav();
      card.querySelector(".mean").textContent = p.vi;
      card.querySelector("blockquote").innerHTML = `${esc(p.ex[0][0])}<span>${esc(p.ex[0][1])}</span>`;
      card.querySelector("[data-say]").dataset.say = p.en;
    }
    const html = suggestions(entries).map((x) => row(x)).join("");
    const same = (el) => { const t = document.createElement("div"); t.innerHTML = html; return el.textContent === t.textContent; };
    if (results) {
      // Từ điển: the suggestions live in the browse view, which may be hidden behind a search.
      const tpl = document.createElement("div");
      tpl.innerHTML = browseHtml;
      const pk = tpl.querySelector("#picks");
      if (pk && !same(pk)) {
        pk.innerHTML = html;
        browseHtml = tpl.innerHTML;
        if (!q.trim()) { renderInto(results, browseHtml); markSaved(results); }
      }
    } else {
      const picks = document.getElementById("picks");
      if (picks && !same(picks)) { renderInto(picks, html); markSaved(picks); }
    }
  }).catch(() => {});
}

/* ---------- welcome page ---------- */
function paintTodayFav() {
  const btn = document.querySelector("[data-today-fav]");
  const link = document.querySelector("#today a.hw");
  if (!btn || !link) return;
  const on = store.state.fav.includes(link.dataset.hw);
  btn.setAttribute("aria-pressed", String(on));
  btn.querySelector("span").textContent = on ? "Đã lưu" : "Lưu";
}

function initWelcome() {
  // Save today's phrase straight from the card.
  document.querySelector("[data-today-fav]")?.addEventListener("click", () => {
    const id = document.querySelector("#today a.hw").dataset.hw;
    const on = store.state.fav.includes(id);
    store.apply({ t: on ? "fav-" : "fav+", e: id });
    toast(on ? "Đã bỏ khỏi yêu thích" : "Đã lưu vào yêu thích");
  });
  paintTodayFav();
  onState(paintTodayFav);

  initSuggest();
  initScene();
  initToon();

  // For people who have used HieuY before: their review and notebook first, no "how it works".
  const me = document.getElementById("me"), how = document.getElementById("how-sec");
  let byId = null, all = [];
  function paintMe() {
    if (!byId) return;
    const s = store.state, used = !isEmpty(s);
    if (how) how.hidden = used;
    me.hidden = !(used || currentUser());
    if (me.hidden) return;
    const st = stats(all, s.review);
    const due = me.querySelector("[data-me-due]"), go = me.querySelector("[data-me-go]");
    if (st.due) { due.textContent = `${st.due} câu đến hạn`; go.textContent = "Ôn ngay"; }
    else if (!st.seen) { due.textContent = "Chưa ôn câu nào"; go.textContent = "Bắt đầu ôn"; }
    else { due.textContent = "Xong rồi, hôm nay hết câu đến hạn"; go.textContent = "Học thêm câu mới"; }
    me.querySelector("[data-me-learned]").textContent = st.seen
      ? `Đã thuộc ${st.learned} câu · đã học ${st.seen} câu`
      : "Vài phút mỗi ngày, câu nào nhớ rồi sẽ quay lại thưa dần.";
    const parts = [`${s.fav.length} câu yêu thích`];
    if (s.lists.length) parts.push(`${s.lists.length} danh sách`);
    if (s.mine.length) parts.push(`${s.mine.length} câu của tôi`);
    me.querySelector("[data-me-count]").textContent = parts.join(" · ");
    const recent = s.fav.slice(-4).reverse().map((id) => byId.get(id)).filter(Boolean);
    renderInto(me.querySelector("[data-me-recent]"), recent.length
      ? recent.map((p) => `<li><a href="${entryUrl(p)}" data-hw="${esc(p.id)}"><b lang="en">${hwHtml(p)}</b><span>${esc(p.vi)}</span></a></li>`).join("")
      : '<li class="me-empty">Chưa lưu câu nào. Mở một câu và bấm “Lưu vào yêu thích”.</li>');
  }
  loadPhrases().then((d) => { byId = d.byId; all = d.entries.map((p) => p.id); paintMe(); }).catch(() => {});
  onState(paintMe);
  onAuth(paintMe);
}

/* The cartoon above "Câu hôm nay": Hỏi types a line in Vietnamese, then Ý answers with the
   English. It starts on the line built into the page, runs only while on screen, and starts
   paused for people who ask for reduced motion; the button pauses and resumes it. */
function initToon() {
  const box = document.getElementById("toon");
  if (!box) return;
  let lines = [];
  try { lines = JSON.parse(box.dataset.lines); } catch { /* keep the built-in line */ }
  if (lines.length < 2) return;
  const a = box.querySelector(".tn-ba"), b = box.querySelector(".tn-bb"), btn = box.querySelector(".toon-pause");
  const DOTS = '<span class="tn-dots"><i></i><i></i><i></i></span>';
  let i = 0, timers = [], running = false, started = false, seen = true;
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const mood = (...c) => { box.classList.remove("think", "say-a", "say-b", "love"); box.classList.add(...c); };
  const say = (ln) => ({
    vi: `<span class="tn-t" lang="vi">${esc(ln.vi)}</span>`,
    en: `<a class="tn-t" lang="en" href="${esc(ln.href)}" tabindex="-1">${esc(ln.en)}</a>`,
  });
  function play() {
    const ln = lines[i % lines.length];
    mood();
    a.classList.remove("on"); b.classList.remove("on");
    at(500, () => { a.innerHTML = DOTS; a.classList.add("on"); mood("think"); });
    at(1600, () => { a.innerHTML = say(ln).vi; mood("say-a"); });
    at(2600, () => mood());
    at(3100, () => { b.innerHTML = DOTS; b.classList.add("on"); });
    at(4000, () => { b.innerHTML = say(ln).en; mood("say-b", "love"); });
    at(5100, () => mood());
    at(8600, () => { a.classList.remove("on"); b.classList.remove("on"); });
    at(9100, () => { i++; play(); });
  }
  function sync() {
    box.classList.toggle("paused", paused);
    btn.setAttribute("aria-pressed", String(paused));
    const run = !paused && seen && !document.hidden;
    if (run === running) return;
    running = run;
    timers.forEach(clearTimeout); timers = [];
    mood();
    if (!run) {
      // Stopped: show the whole exchange, never a half-typed one.
      const ln = say(lines[i % lines.length]);
      a.innerHTML = ln.vi; b.innerHTML = ln.en;
      a.classList.add("on"); b.classList.add("on");
      return;
    }
    // The first time, let the line already on the page stay a moment before moving on.
    at(started ? 300 : 3000, () => { if (!started) { started = true; i = 1; } play(); });
  }
  btn.addEventListener("click", () => { paused = !paused; sync(); });
  document.addEventListener("visibilitychange", sync);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }).observe(box);
  }
  sync();
}

/* Live suggestions under the welcome page's search box (suggest.js). Enter with nothing picked,
   or "Xem tất cả", goes to the full results in Từ điển. */
function initSuggest() {
  const input = document.getElementById("hq");
  const s = attachSuggest({ input, box: document.getElementById("hsug"), form: input.form, id: "hsug" });
  // "Thử" chips show their suggestions here instead of leaving the page.
  document.querySelector(".hero .try")?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-q]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    input.value = a.dataset.q;
    input.focus();
    s.update();
  });
}

/* The scene strip under the hero: Hà Nội is built into the page; any other scene is fetched as
   /scenes/<id>.svg and put in its place. The choice is kept on this device (public/boot.js
   applies it before the page paints). */
function initScene() {
  const box = document.getElementById("scene");
  if (!box) return;
  const art = box.querySelector(".scene-art"), btn = box.querySelector(".scene-pick"), menu = document.getElementById("scene-menu");
  const root = document.documentElement;
  const cache = new Map([[DEFAULT_SCENE, art.innerHTML]]);
  let want = "";

  function label(id) {
    const sc = sceneById(id);
    box.querySelector("[data-scene-name]").textContent = sc ? sc.name : "Chọn phong cảnh";
    box.querySelector("[data-scene-place]").textContent = sc ? sc.place : "";
    menu.querySelectorAll("[data-scene]").forEach((b) => b.hasAttribute("aria-pressed") && b.setAttribute("aria-pressed", String(b.dataset.scene === id)));
  }
  async function show(id) {
    want = id;
    label(id);
    if (id === "none" || art.dataset.art === id) return;
    let html = cache.get(id);
    if (!html) {
      art.classList.add("loading");
      try {
        const r = await fetch(`/scenes/${id}.svg`);
        if (!r.ok) throw new Error(r.status);
        html = await r.text();
        cache.set(id, html);
      } catch {
        art.classList.remove("loading");
        toast("Chưa tải được phong cảnh này. Kiểm tra kết nối mạng");
        return;
      }
    }
    if (want !== id) return;
    art.innerHTML = html;
    art.dataset.art = id;
    requestAnimationFrame(() => art.classList.remove("loading"));
  }
  function choose(id) {
    try { localStorage.setItem(SCENE_KEY, id); } catch { /* ignore */ }
    root.dataset.scene = id;
    show(id);
  }
  function open(on) {
    menu.hidden = !on;
    btn.setAttribute("aria-expanded", String(on));
    if (on) (menu.querySelector('[aria-pressed="true"]') || menu.querySelector("button"))?.focus();
  }

  const saved = root.dataset.scene;
  show(SCENES.some((x) => x.id === saved) || saved === "none" ? saved : DEFAULT_SCENE);

  btn.addEventListener("click", () => open(menu.hidden));
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-scene]");
    if (!b) return;
    choose(b.dataset.scene);
    open(false);
    btn.focus();
    if (b.dataset.scene === "none") toast("Đã ẩn phong cảnh. Bấm “Chọn phong cảnh” để bật lại");
  });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { open(false); btn.focus(); } });
  document.addEventListener("click", (e) => { if (!menu.hidden && !box.querySelector(".scene-ui").contains(e.target)) open(false); });
}
