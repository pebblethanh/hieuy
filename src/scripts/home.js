/* Welcome page and Từ điển page.
   - Từ điển: live search; the query is kept in the address bar as ?q=.
   - Both: today's phrase and suggestions follow the visitor's date, not the build date. */
import { loadPhrases, renderInto, markSaved, toast } from "./core.js";
import { search } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { row, empty, entryUrl, todayIdx, suggestions } from "../lib/views.js";

export function init() {
  const d = new Date();
  document.querySelectorAll("[data-today-date]").forEach((el) => (el.textContent = ` · ${d.getDate()}/${d.getMonth() + 1}`));

  const results = document.getElementById("results");
  let browseHtml = results ? results.innerHTML : "";
  let q = "";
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
        renderInto(results, `<section class="sec"><div class="sec-h"><h2>${hits.length} kết quả cho “${esc(query)}”</h2></div>` +
          (hits.length
            ? `<div class="rows">${hits.map((p) => row(p)).join("")}</div>`
            : empty(`Chưa có mục này trong từ điển. <a href="${esc(add)}">Ghi “${esc(query)}” vào Sổ tay</a> để nhớ tìm cách nói sau.`)) +
          "</section>");
        markSaved(results);
      }).catch(() => toast("Không tải được từ điển. Kiểm tra kết nối mạng"));
    }
    function setQuery(v, { push = false, fromUrl = false } = {}) {
      q = v;
      if (input.value !== v) input.value = v;
      paint();
      if (fromUrl) return;
      clearTimeout(urlTimer);
      const write = () => {
        const u = new URL(location.href);
        if (q.trim()) u.searchParams.set("q", q.trim()); else u.searchParams.delete("q");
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
    addEventListener("popstate", () => setQuery(new URL(location.href).searchParams.get("q") || "", { fromUrl: true }));
    const initial = new URL(location.href).searchParams.get("q");
    if (initial) setQuery(initial, { fromUrl: true });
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
