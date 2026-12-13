/* Welcome page and Từ điển page.
   - Từ điển: live search; the query is kept in the address bar as ?q=.
   - Both: today's phrase and suggestions follow the visitor's date, not the build date. */
import { loadPhrases, renderInto, markSaved, toast, store, onState, onAuth, currentUser } from "./core.js";
import { isEmpty } from "../lib/store.js";
import { stats } from "../lib/srs.js";
import { SCENES, DEFAULT_SCENE, SCENE_KEY, sceneById } from "../lib/scenes/meta.js";
import { search } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { row, empty, entryUrl, todayIdx, suggestions, paginate, pager } from "../lib/views.js";
import { PV_CAT } from "../lib/phrasal.js";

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
        renderInto(results, `<section class="sec"><div class="sec-h"><h2>${hits.length} kết quả cho “${esc(query)}”</h2></div>` +
          (hits.length
            ? `<div class="rows">${hits.slice(pg.start, pg.end).map((p) => row(p)).join("")}</div>${pager(pg.cur, pg.pages, href)}`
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
  loadPhrases().then(({ entries }) => {
    // Today's phrase is a sentence, never a bare phrasal verb (the build picks the same way).
    const phrases = entries.filter((x) => x.c !== PV_CAT);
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
      ? recent.map((p) => `<li><a href="${entryUrl(p)}" data-hw="${esc(p.id)}"><b lang="en">${esc(p.en)}</b><span>${esc(p.vi)}</span></a></li>`).join("")
      : '<li class="me-empty">Chưa lưu câu nào. Mở một câu và bấm “Lưu vào yêu thích”.</li>');
  }
  loadPhrases().then((d) => { byId = d.byId; all = d.entries.map((p) => p.id); paintMe(); }).catch(() => {});
  onState(paintMe);
  onAuth(paintMe);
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
      box.innerHTML = hits.slice(0, 5).map((p, i) =>
        `<a role="option" id="hsug-${i}" class="sug-o" href="${entryUrl(p)}" data-hw="${esc(p.id)}" tabindex="-1"><b lang="en">${esc(p.en)}</b><span>${esc(p.vi)}</span></a>`).join("") +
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
