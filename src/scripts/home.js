/* Welcome page and Từ điển page.
   - Từ điển: live search; the query is kept in the address bar as ?q=.
   - Both: today's phrase and suggestions follow the visitor's date, not the build date. */
import { loadPhrases, renderInto, markSaved, toast } from "./core.js";
import { search } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { row, empty, entryUrl, todayIdx, suggestions, paginate, pager } from "../lib/views.js";

export function init() {
  const d = new Date();
  document.querySelectorAll("[data-today-date]").forEach((el) => (el.textContent = ` · ${d.getDate()}/${d.getMonth() + 1}`));

  const results = document.getElementById("results");
  let browseHtml = results ? results.innerHTML : "";
  let q = "", page = 1;
  const input = document.getElementById("q");
  if (input && results) initSearch();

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
    const p = entries[todayIdx(entries.length)];
    const card = document.getElementById("today");
    const link = card && card.querySelector("a.hw");
    if (link && link.dataset.hw !== p.id) {
      link.href = entryUrl(p); link.dataset.hw = p.id; link.dataset.hwid = p.id; link.textContent = p.en;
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
