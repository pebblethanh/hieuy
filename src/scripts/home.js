/* Home: live search (query kept in the address bar as ?q=) and today's phrase. */
import { loadPhrases, renderInto, markSaved, toast } from "./core.js";
import { search } from "../lib/search.js";
import { esc } from "../lib/text.js";
import { row, empty, entryUrl, todayIdx, suggestions } from "../lib/views.js";

export function init() {
  const input = document.getElementById("q");
  const results = document.getElementById("results");
  let browseHtml = results.innerHTML;
  let q = "", urlTimer = null;

  const d = new Date();
  document.querySelector("[data-today-date]").textContent = ` · ${d.getDate()}/${d.getMonth() + 1}`;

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
  document.querySelector(".try").addEventListener("click", (e) => {
    const b = e.target.closest("[data-q]");
    if (b) setQuery(b.dataset.q, { push: true });
  });
  addEventListener("popstate", () => setQuery(new URL(location.href).searchParams.get("q") || "", { fromUrl: true }));

  const initial = new URL(location.href).searchParams.get("q");
  if (initial) setQuery(initial, { fromUrl: true });

  // The page was built on some earlier day; show today's phrase for today.
  loadPhrases().then(({ entries }) => {
    const p = entries[todayIdx(entries.length)];
    const card = document.getElementById("today");
    const link = card.querySelector("a.hw");
    if (link.dataset.hw !== p.id) {
      link.href = entryUrl(p); link.dataset.hw = p.id; link.dataset.hwid = p.id; link.textContent = p.en;
      card.querySelector(".mean").textContent = p.vi;
      card.querySelector("blockquote").innerHTML = `${esc(p.ex[0][0])}<span>${esc(p.ex[0][1])}</span>`;
      card.querySelector("[data-say]").dataset.say = p.en;
      const picks = document.getElementById("picks");
      if (picks) { picks.innerHTML = suggestions(entries).map((x) => row(x)).join(""); browseHtml = results.innerHTML; markSaved(picks); }
    }
  }).catch(() => {});
}
