/* Live suggestions under a search box (an ARIA combobox), shared by the welcome page's search
   and the quick search (core.js: the header button, "/" and Ctrl/⌘ K).
   - Empty box: recent searches (src/lib/recent.js), and a way to clear them.
   - Typing: collections the query names, then the best matches with the matched words marked,
     a "showing results for …" line when a typo was fixed, and "see all" for the Từ điển page.
   A search is remembered when it is submitted or one of its results is opened. */
import { loadPhrases } from "./core.js";
import { searchPlus } from "../lib/search.js";
import { esc, fold, markWords } from "../lib/text.js";
import { entryUrl, hwHtml, kindLabel } from "../lib/views.js";
import { findCols, colUrl } from "../lib/collections.js";
import { topicIcon } from "../lib/icons.js";
import { getRecent, addRecent, clearRecent } from "../lib/recent.js";

/* Collections the query names ("thanh ngu", "slang", "phrasal verb"…), shown as a way into the
   whole collection. */
const PV_KW = ["cum dong tu", "phrasal verb", "phrasal verbs"];
export function colMatches(query) {
  const q = fold(query).trim();
  const tiles = findCols(query).map((c) => ({ href: colUrl(c), icon: c.id, name: c.name, en: c.en }));
  if (q.length >= 3 && PV_KW.some((k) => k.startsWith(q) || ` ${q} `.includes(` ${k} `))) tiles.push({ href: "/cum-dong-tu", icon: "dongtu", name: "Cụm động từ", en: "Phrasal verbs" });
  return tiles;
}

const MAG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>';
const CLOCK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
export const dictUrl = (q) => `/tu-dien?q=${encodeURIComponent(q)}`;
const TRY = ["cạn lời", "bận quá", "không gấp đâu", "lâu rồi không gặp", "xin lỗi đến muộn", "hết tiền"];

/**
 * Wire a search box to its suggestion list. `id` prefixes the options' ids. `max` results show.
 * `inline`: the list is part of a panel (the quick search) and never closes on its own.
 * Returns { update, close } for the page to call (e.g. after filling the box from a chip).
 */
export function attachSuggest({ input, box, form, id, max = 5, inline = false }) {
  let active = -1, seq = 0;
  const opts = () => [...box.querySelectorAll("[role=option]")];
  function close() {
    if (inline) { box.innerHTML = ""; return; }
    box.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1;
  }
  function open(html) {
    box.innerHTML = html;
    active = -1; input.removeAttribute("aria-activedescendant");
    box.hidden = false; input.setAttribute("aria-expanded", "true");
  }
  function setActive(i) {
    const o = opts();
    if (!o.length) return;
    active = (i + o.length) % o.length;
    o.forEach((el, k) => el.classList.toggle("on", k === active));
    input.setAttribute("aria-activedescendant", o[active].id);
    o[active].scrollIntoView({ block: "nearest" });
  }
  function recent() {
    const list = getRecent();
    // The quick search has no "Thử" chips of its own: offer some until there is a history.
    if (!list.length && inline) {
      return open(`<p class="sug-h" role="presentation">Thử tìm</p>` + TRY.map((q, i) =>
        `<a role="option" id="${id}-t${i}" class="sug-o sug-rc" href="${esc(dictUrl(q))}" data-recent="${esc(q)}" tabindex="-1">${MAG}<b>${esc(q)}</b></a>`).join(""));
    }
    if (!list.length) return close();
    open(`<p class="sug-h" role="presentation">Tìm gần đây</p>` +
      list.map((q, i) => `<a role="option" id="${id}-r${i}" class="sug-o sug-rc" href="${esc(dictUrl(q))}" data-recent="${esc(q)}" tabindex="-1">${CLOCK}<b>${esc(q)}</b></a>`).join("") +
      `<button type="button" role="option" id="${id}-clr" class="sug-all sug-clr" data-clear-recent tabindex="-1">Xoá lịch sử tìm kiếm</button>`);
  }
  function update() {
    const query = input.value.trim(), mine = ++seq;
    if (!query) return recent();
    loadPhrases().then(({ entries }) => {
      if (mine !== seq) return;
      const r = searchPlus(entries, query);
      // A dropdown is for likely picks: leave example-only matches to the full list when better ones exist.
      const strong = r.hits.filter((_, i) => r.scores[i] >= 20);
      const hits = strong.length ? strong : r.hits.length ? r.hits : r.near;
      const cols = colMatches(query);
      open((r.fixed ? `<p class="sug-fix" role="presentation">Đang hiện kết quả cho “${esc(r.fixed)}”</p>` : "") +
        (!r.hits.length && r.near.length ? `<p class="sug-fix" role="presentation">Chưa có câu khớp đủ. Gần giống:</p>` : "") +
        cols.map((t, i) =>
          `<a role="option" id="${id}-c${i}" class="sug-o sug-col" href="${t.href}" tabindex="-1">${topicIcon(t.icon, 18)}<b>Bộ sưu tập · ${esc(t.name)}</b><span lang="en">${esc(t.en)}</span></a>`).join("") +
        hits.slice(0, max).map((p, i) =>
          `<a role="option" id="${id}-${i}" class="sug-o" href="${entryUrl(p)}" data-hw="${esc(p.id)}" tabindex="-1"><b lang="en">${markWords(hwHtml(p), r.words)}</b><span>${markWords(esc(p.vi), r.words)}</span><i class="sug-k">${esc(kindLabel(p, true))}</i></a>`).join("") +
        `<a role="option" id="${id}-all" class="sug-all" href="${esc(dictUrl(r.fixed || query))}" tabindex="-1">${r.hits.length
          ? (r.hits.length > max ? `Xem tất cả ${r.hits.length} kết quả →` : "Mở trong Từ điển →")
          : `Chưa có “${esc(query)}”. Tra trong Từ điển →`}</a>`);
    }).catch(() => close());
  }
  function choose(el, e) {
    if (el.hasAttribute("data-clear-recent")) { e?.preventDefault(); clearRecent(); recent(); input.focus(); return; }
    if (el.dataset.recent != null) { e?.preventDefault(); input.value = el.dataset.recent; input.focus(); update(); return; }
    if (input.value.trim()) addRecent(input.value.trim());
    if (!e) location.href = el.href;
  }
  let frame = 0; // at most one update per frame while typing
  input.addEventListener("input", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); });
  input.addEventListener("focus", update);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (box.hidden) { update(); return; }
      e.preventDefault(); setActive(active + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "Enter" && !box.hidden && active >= 0) {
      e.preventDefault(); choose(opts()[active]);
    } else if (e.key === "Escape" && !box.hidden && !inline) {
      e.preventDefault(); e.stopPropagation(); close();
    }
  });
  box.addEventListener("click", (e) => { const o = e.target.closest("[role=option]"); if (o) choose(o, e); });
  // Keep focus in the box while clicking a suggestion; close when focus leaves the form.
  box.addEventListener("mousedown", (e) => e.preventDefault());
  form.addEventListener("submit", () => { if (input.value.trim()) addRecent(input.value.trim()); });
  if (!inline) {
    form.addEventListener("focusout", () => setTimeout(() => { if (!form.contains(document.activeElement)) close(); }, 0));
    document.addEventListener("click", (e) => { if (!form.contains(e.target)) close(); });
  }
  return { update, close };
}
