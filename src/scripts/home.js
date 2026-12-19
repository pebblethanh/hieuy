/* Welcome page and Từ điển page.
   - Từ điển: live search; the query is kept in the address bar as ?q=.
   - Both: today's phrase and suggestions follow the visitor's date, not the build date. */
import { loadPhrases, renderInto, markSaved, toast, store, onState, onAuth, currentUser } from "./core.js";
import { isEmpty } from "../lib/store.js";
import { stats } from "../lib/srs.js";
import { SCENES, DEFAULT_SCENE, SCENE_KEY, sceneById } from "../lib/scenes/meta.js";
import { search } from "../lib/search.js";
import { esc, fold } from "../lib/text.js";
import { findCols, colUrl } from "../lib/collections.js";
import { topicIcon } from "../lib/icons.js";
import { row, empty, entryUrl, todayIdx, suggestions, paginate, pager, hwHtml } from "../lib/views.js";

/* Collections the query names ("thanh ngu", "slang", "phrasal verb"…), shown above the results
   as a way into the whole collection. */
const PV_KW = ["cum dong tu", "phrasal verb", "phrasal verbs"];
function colMatches(query) {
  const q = fold(query).trim();
  const tiles = findCols(query).map((c) => ({ href: colUrl(c), icon: c.id, name: c.name, en: c.en }));
  if (q.length >= 3 && PV_KW.some((k) => k.startsWith(q) || ` ${q} `.includes(` ${k} `))) tiles.push({ href: "/cum-dong-tu", icon: "dongtu", name: "Cụm động từ", en: "Phrasal verbs" });
  return tiles;
}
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
    let urlTimer = null;
    function paint() {
      const query = q.trim();
      if (!query) { renderInto(results, browseHtml); markSaved(results); return; }
      loadPhrases().then(({ entries }) => {
        if (q.trim() !== query) return;
        const hits = search(entries, query);
        const add = `/so-tay?add=${encodeURIComponent(query)}`;
        const pg = paginate(hits.length, page);
        const href = (n) => { const u = new URL(location.href); u.searchParams.set("q", query); if (n > 1) u.searchParams.set("trang", n); else u.searchParams.delete("trang"); return u.pathname + u.search; };
        const cols = colShortcuts(query);
        renderInto(results, `<section class="sec"><div class="sec-h"><h2>${hits.length || !cols ? `${hits.length} kết quả` : "Kết quả"} cho “${esc(query)}”</h2></div>` + cols +
          (hits.length || cols
            ? (hits.length ? `<div class="rows">${hits.slice(pg.start, pg.end).map((p) => row(p)).join("")}</div>${pager(pg.cur, pg.pages, href)}` : "")
            : empty(`Chưa có mục này trong từ điển. <a href="${esc(add)}">Ghi “${esc(query)}” vào Sổ tay</a> để nhớ tìm cách nói sau.`)) +
          "</section>");
        markSaved(results);
      }).catch(() => toast("Không tải được từ điển. Kiểm tra kết nối mạng"));
    }
    function setQuery(v, { push = false, fromUrl = false, pg = 1 } = {}) {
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
    input.form.addEventListener("submit", (e) => { e.preventDefault(); setQuery(input.value, { push: true }); input.blur(); });
    document.querySelector(".try")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-q]");
      if (b) setQuery(b.dataset.q, { push: true });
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

/* Live suggestions under the welcome page's search box (an ARIA combobox). Enter with nothing
   picked, or "Xem tất cả", goes to the full results in Từ điển. */
function initSuggest() {
  const input = document.getElementById("hq"), box = document.getElementById("hsug"), form = input.form;
  let active = -1, seq = 0;
  const opts = () => [...box.querySelectorAll("[role=option]")];
  function close() {
    box.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1;
  }
  function setActive(i) {
    const o = opts();
    if (!o.length) return;
    active = (i + o.length) % o.length;
    o.forEach((el, k) => el.classList.toggle("on", k === active));
    input.setAttribute("aria-activedescendant", o[active].id);
    o[active].scrollIntoView({ block: "nearest" });
  }
  function update() {
    const query = input.value.trim(), mine = ++seq;
    if (!query) return close();
    loadPhrases().then(({ entries }) => {
      if (mine !== seq) return;
      const hits = search(entries, query);
      const all = `/tu-dien?q=${encodeURIComponent(query)}`;
      box.innerHTML = colMatches(query).map((t, i) =>
        `<a role="option" id="hsug-c${i}" class="sug-o sug-col" href="${t.href}" tabindex="-1">${topicIcon(t.icon, 18)}<b>Bộ sưu tập · ${esc(t.name)}</b><span lang="en">${esc(t.en)}</span></a>`).join("") +
        hits.slice(0, 5).map((p, i) =>
        `<a role="option" id="hsug-${i}" class="sug-o" href="${entryUrl(p)}" data-hw="${esc(p.id)}" tabindex="-1"><b lang="en">${hwHtml(p)}</b><span>${esc(p.vi)}</span></a>`).join("") +
        `<a role="option" id="hsug-all" class="sug-all" href="${esc(all)}" tabindex="-1">${hits.length
          ? (hits.length > 5 ? `Xem tất cả ${hits.length} kết quả →` : "Mở trong Từ điển →")
          : `Chưa có “${esc(query)}”. Tra trong Từ điển →`}</a>`;
      active = -1; input.removeAttribute("aria-activedescendant");
      box.hidden = false; input.setAttribute("aria-expanded", "true");
    }).catch(() => close());
  }
  input.addEventListener("input", update);
  input.addEventListener("focus", () => { if (input.value.trim()) update(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (box.hidden) { update(); return; }
      e.preventDefault(); setActive(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && !box.hidden && active >= 0) {
      e.preventDefault(); location.href = opts()[active].href;
    } else if (e.key === "Escape" && !box.hidden) {
      e.preventDefault(); close();
    }
  });
  // Keep focus in the box while clicking a suggestion; close when focus leaves the form.
  box.addEventListener("mousedown", (e) => e.preventDefault());
  form.addEventListener("focusout", () => setTimeout(() => { if (!form.contains(document.activeElement)) close(); }, 0));
  document.addEventListener("click", (e) => { if (!form.contains(e.target)) close(); });
  // "Thử" chips show their suggestions here instead of leaving the page.
  document.querySelector(".hero .try")?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-q]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    input.value = a.dataset.q;
    input.focus();
    update();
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
    requestAnimationFrame(() => { art.classList.remove("loading"); sketch(); });
  }
  /* The scene draws itself like a sketch: each ink line is traced, left to right across what is
     on screen, then coloured in, with the hand-drawn wobble on while it draws. Once a visit (and
     on every change of scene); never for people who ask for reduced motion. */
  let sketchT = 0;
  function sketch() {
    root.classList.remove("sk-pre");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const svg = art.querySelector("svg"), frame = art.getBoundingClientRect();
    if (!svg || !frame.width) return;
    svg.querySelectorAll(".ink :is(path,rect,circle,ellipse,polygon,polyline,line)").forEach((el) => {
      el.setAttribute("pathLength", "1");
      const r = el.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (r.left + r.width / 2 - frame.left) / frame.width));
      el.style.setProperty("--sk", `${(x * 2 + Math.random() * 0.25).toFixed(2)}s`);
    });
    art.classList.remove("sketch");
    void art.offsetWidth; // restart the animations
    art.classList.add("sketch");
    clearTimeout(sketchT);
    sketchT = setTimeout(() => art.classList.remove("sketch"), 4200);
    try { sessionStorage.setItem("hieuy-sketched", "1"); } catch { /* ignore */ }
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
  // First visit this session: sketch the built-in scene when it comes into view.
  if (root.classList.contains("sk-pre")) {
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) { root.classList.remove("sk-pre"); return; }
        io.disconnect();
        sketch();
      }, { threshold: 0.25 });
      io.observe(art);
    } else root.classList.remove("sk-pre");
  }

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
