/* Lookup screen (home, topic and phrase pages): search, the list on the left, and the phrase
   panel on the right.
   - Typing searches live; the query is kept in the address bar as ?q=.
   - On wide screens, picking a phrase shows it on the right without reloading the page (like a
     mail app), and the address bar changes to the phrase's own URL, so Back, reload and sharing
     all work. On narrow screens links simply open the phrase page.
   - Keys: / search, ← → previous/next phrase in the topic, ↑ ↓ move along the list, Esc clears. */
import { store, onState, toast, renderInto, loadPhrases, markSaved, setCrumbs, dueCount } from "./core.js";
import { uuid } from "../lib/store.js";
import { search } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { row, empty, detail, entryUrl, todayIdx, suggestions } from "../lib/views.js";

const WIDE = matchMedia("(min-width: 1060px)");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function init() {
  const root = document.querySelector("[data-lookup]");
  const mode = root.dataset.mode;
  const input = document.getElementById("q");
  const results = document.getElementById("results");
  const det = document.getElementById("detail");
  const headTag = mode === "entry" ? "h1" : "h2";
  const now = new Date();
  document.querySelectorAll("[data-today-date]").forEach((el) => (el.textContent = ` · ${now.getDate()}/${now.getMonth() + 1}`));
  const start = { path: location.pathname, detail: det.innerHTML, title: document.title, crumbs: document.getElementById("crumbs").innerHTML, sel: root.dataset.sel || null };
  let selId = start.sel;
  let defaultHtml = results.innerHTML;
  let q = "", urlTimer = null;

  /* ---------- list ---------- */
  function markCur() {
    results.querySelectorAll("a.er").forEach((a) => {
      if (a.dataset.hw === selId) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  function paintList() {
    const query = q.trim();
    if (!query) { renderInto(results, defaultHtml); markCur(); markSaved(results); return; }
    loadPhrases().then(({ entries }) => {
      if (q.trim() !== query) return;
      const hits = search(entries, query);
      const add = `/so-tay?add=${encodeURIComponent(query)}`;
      renderInto(results, `<div class="list-h"><h2 class="list-title">Kết quả cho “${esc(query)}”</h2><span class="ct">${hits.length} câu</span></div>` +
        (hits.length
          ? `<div class="rows">${hits.map((p) => row(p, { q: query, cur: p.id === selId })).join("")}</div>`
          : empty(`Chưa có câu này trong từ điển. <a href="${esc(add)}">Ghi “${esc(query)}” vào Sổ tay</a> để nhớ tìm cách nói sau.`)));
      results.scrollTop = 0;
      markSaved(results);
    }).catch(() => toast("Không tải được từ điển. Kiểm tra kết nối mạng"));
  }
  function setQuery(v, { push = false, fromUrl = false } = {}) {
    q = v;
    if (input.value !== v) input.value = v;
    paintList();
    if (fromUrl) return;
    clearTimeout(urlTimer);
    const write = () => {
      const u = new URL(location.href);
      if (q.trim()) u.searchParams.set("q", q.trim()); else u.searchParams.delete("q");
      if (u.href !== location.href) history[push ? "pushState" : "replaceState"](history.state, "", u);
    };
    if (push) write(); else urlTimer = setTimeout(write, 400);
  }
  input.addEventListener("input", () => setQuery(input.value));
  input.addEventListener("focus", () => loadPhrases().catch(() => {}), { once: true });
  input.form.addEventListener("submit", (e) => { e.preventDefault(); setQuery(input.value, { push: true }); input.blur(); });
  root.querySelector(".try")?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-q]");
    if (b) setQuery(b.dataset.q, { push: true });
  });

  /* ---------- phrase panel ---------- */
  async function select(id, { push = true } = {}) {
    const { entries, byId, categories } = await loadPhrases();
    const p = byId.get(id);
    if (!p) return;
    const sib = entries.filter((x) => x.c === p.c), k = sib.indexOf(p);
    const html = `<div class="detail-in">${detail(p, { prev: sib[k - 1], next: sib[k + 1], h: headTag })}</div>`;
    const swap = () => { det.innerHTML = html; det.scrollTop = 0; selId = id; markCur(); paintEntry(store.state); };
    if (document.startViewTransition && !reduce) {
      const r = document.documentElement;
      r.classList.add("swap");
      document.startViewTransition(swap).finished.finally(() => r.classList.remove("swap"));
    } else swap();
    const cat = categories.find((c) => c.id === p.c);
    setCrumbs([{ label: "Chủ đề", href: "/chu-de" }, { label: cat.name, href: `/chu-de/${cat.id}` }, { label: p.en }]);
    document.title = `${p.en.replace(/[.!?…]+$/, "")} nghĩa là gì? · HieuY`;
    if (push) {
      const u = new URL(entryUrl(p), location.origin);
      if (q.trim()) u.searchParams.set("q", q.trim());
      history.pushState({ sel: id }, "", u);
    }
    try { sessionStorage.setItem("hieuy-hw", id); } catch { /* ignore */ }
  }
  function restoreStart() {
    det.innerHTML = start.detail;
    selId = start.sel;
    document.getElementById("crumbs").innerHTML = start.crumbs;
    document.title = start.title;
    markCur();
    paintEntry(store.state);
    paintQuick(store.state);
    fixToday();
  }
  root.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-hw]");
    if (!a || !WIDE.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    select(a.dataset.hw);
  });
  addEventListener("popstate", () => {
    const u = new URL(location.href);
    const nq = u.searchParams.get("q") || "";
    if (nq !== q) setQuery(nq, { fromUrl: true });
    if (u.pathname === start.path) return restoreStart();
    const m = u.pathname.match(/^\/e\/([^/]+)$/);
    if (!m) return location.reload();
    loadPhrases().then(({ entries }) => {
      const p = entries.find((x) => x.slug === decodeURIComponent(m[1]));
      if (p) select(p.id, { push: false }); else location.reload();
    });
  });

  /* favourites and lists, for whichever phrase is showing */
  function paintEntry(s) {
    const art = det.querySelector(".entry");
    if (!art) return;
    const id = art.dataset.id, fb = art.querySelector("[data-fav]"), fav = s.fav.includes(id);
    fb.setAttribute("aria-pressed", String(fav));
    fb.querySelector("span").textContent = fav ? "Đã lưu" : "Lưu";
    fb.title = fav ? "Bỏ khỏi yêu thích" : "Lưu vào yêu thích";
    const sheet = art.querySelector("#sheet");
    if (!sheet.hidden) paintSheet(s, sheet, id);
  }
  function paintSheet(s, sheet, id) {
    renderInto(sheet,
      `<p class="sheet-h">Thêm vào danh sách</p>` +
      s.lists.map((l) => `<label><input type="checkbox" data-tog="${esc(l.id)}"${l.items.includes(id) ? " checked" : ""}> ${esc(l.name)}</label>`).join("") +
      `<form class="newl" data-newl><input class="inp" name="nl" maxlength="30" placeholder="Danh sách mới" aria-label="Tên danh sách mới" required><button type="submit" class="btn sm">Tạo</button></form>`);
  }
  function setSheet(open, { focusBtn = false } = {}) {
    const art = det.querySelector(".entry");
    if (!art) return;
    const sheet = art.querySelector("#sheet"), btn = art.querySelector("[data-sheet]");
    if (sheet.hidden === !open) return;
    sheet.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      paintSheet(store.state, sheet, art.dataset.id);
      (sheet.querySelector("input[type=checkbox]") || sheet.querySelector("input"))?.focus();
    } else if (focusBtn) btn.focus();
  }
  det.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    const art = b && b.closest(".entry");
    if (!art) return;
    const id = art.dataset.id;
    if (b.dataset.fav) {
      const on = store.state.fav.includes(id);
      store.apply({ t: on ? "fav-" : "fav+", e: id });
      toast(on ? "Đã bỏ khỏi yêu thích" : "Đã lưu vào yêu thích");
    } else if (b.dataset.sheet != null) {
      setSheet(art.querySelector("#sheet").hidden);
    }
  });
  det.addEventListener("change", (e) => {
    const t = e.target;
    if (!t.dataset.tog) return;
    const id = t.closest(".entry").dataset.id;
    const l = store.state.lists.find((x) => x.id === t.dataset.tog);
    if (!l) return;
    store.apply({ t: t.checked ? "item+" : "item-", l: l.id, e: id });
    if (t.checked) toast(`Đã thêm vào “${l.name}”`);
  });
  det.addEventListener("submit", (e) => {
    if (!e.target.matches("[data-newl]")) return;
    e.preventDefault();
    const id = e.target.closest(".entry").dataset.id;
    const inp = e.target.elements.nl;
    const name = inp.value.trim();
    if (!name) return inp.focus();
    const existing = store.state.lists.find((l) => l.name.trim().toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"));
    const lid = existing ? existing.id : uuid();
    if (!existing) store.apply({ t: "list+", id: lid, name });
    store.apply({ t: "item+", l: lid, e: id });
    toast(existing ? `Đã thêm vào “${existing.name}”` : `Đã tạo “${name}”`);
    det.querySelector(`#sheet [data-tog="${CSS.escape(lid)}"]`)?.focus();
  });
  document.addEventListener("click", (e) => {
    const sheet = det.querySelector("#sheet");
    if (sheet && !sheet.hidden && !e.target.closest(".entry-acts")) setSheet(false);
  });

  /* ---------- keyboard ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const t = e.target;
    const typing = t.closest && t.closest("input,textarea,select,[contenteditable]");
    if (e.key === "Escape") {
      const sheet = det.querySelector("#sheet");
      if (sheet && !sheet.hidden) { setSheet(false, { focusBtn: true }); return; }
      if (t === input && input.value) { setQuery("", { push: true }); return; }
    }
    if (typing) {
      if (t === input && e.key === "ArrowDown") { const a = results.querySelector("a.er"); if (a) { e.preventDefault(); a.focus(); } }
      return;
    }
    if (e.key === "/") { e.preventDefault(); input.focus(); input.select(); return; }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const a = det.querySelector(`.pager a[data-dir="${e.key === "ArrowLeft" ? "prev" : "next"}"]`);
      if (a) { e.preventDefault(); a.click(); }
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && t.matches && t.matches("a.er")) {
      const rows = [...results.querySelectorAll("a.er")], i = rows.indexOf(t);
      const to = e.key === "ArrowDown" ? rows[i + 1] : rows[i - 1];
      e.preventDefault();
      if (to) to.focus(); else if (e.key === "ArrowUp") input.focus();
    }
  });

  /* ---------- today's phrase and the welcome panel ---------- */
  function fixToday() {
    if (mode !== "home") return;
    // The page was built on some earlier day; show today's phrase for today.
    loadPhrases().then(({ entries }) => {
      const p = entries[todayIdx(entries.length)];
      const upd = (card) => {
        const link = card.querySelector("a.hw");
        if (link.dataset.hw === p.id) return;
        link.href = entryUrl(p); link.dataset.hw = p.id; if (link.dataset.hwid) link.dataset.hwid = p.id; link.textContent = p.en;
        card.querySelector(".mean").textContent = p.vi;
        const bq = card.querySelector("blockquote");
        if (bq) bq.innerHTML = `${esc(p.ex[0][0])}<span>${esc(p.ex[0][1])}</span>`;
        card.querySelector("[data-say]").dataset.say = p.en;
      };
      document.querySelectorAll("[data-today]").forEach(upd);
      const tpl = document.createElement("div");
      tpl.innerHTML = defaultHtml;
      tpl.querySelectorAll("[data-today]").forEach(upd);
      const picks = tpl.querySelector("#picks"), html = suggestions(entries).map((x) => row(x)).join("");
      if (picks && picks.innerHTML !== html) picks.innerHTML = html;
      if (tpl.innerHTML === defaultHtml) return;
      defaultHtml = tpl.innerHTML;
      if (!q.trim()) { renderInto(results, defaultHtml); markSaved(results); }
    }).catch(() => {});
  }
  function paintQuick(s) {
    const due = det.querySelector("[data-quick-due]");
    if (!due) return;
    const n = dueCount(s);
    due.textContent = n;
    det.querySelector("[data-quick-due-label]").textContent = n ? "thẻ đến hạn hôm nay" : "thẻ đến hạn · học thêm câu mới";
    det.querySelector("[data-quick-saved]").textContent = s.fav.length;
  }

  /* ---------- start ---------- */
  const params = new URL(location.href).searchParams;
  if (params.get("q")) setQuery(params.get("q"), { fromUrl: true });
  if (params.has("focus")) {
    params.delete("focus");
    history.replaceState(null, "", location.pathname + (params.size ? "?" + params : ""));
    input.focus();
  }
  if (mode === "entry") try { sessionStorage.setItem("hieuy-hw", selId); } catch { /* ignore */ }
  results.querySelector("a.er[aria-current]")?.scrollIntoView({ block: "nearest" });
  fixToday();
  paintEntry(store.state);
  paintQuick(store.state);
  onState((s) => { paintEntry(s); paintQuick(s); });
}
