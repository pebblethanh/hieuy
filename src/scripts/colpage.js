/* A collection page (src/pages/bo-suu-tap/[slug].astro): the filter box narrows the items as you
   type, and the group chips (which stay at the top while you scroll) mark the group in view. */
import { fold } from "../lib/text.js";

export function init() {
  const body = document.querySelector("[data-colpage]");
  if (!body) return;
  const input = document.querySelector("[data-colfilter]");
  const empty = document.querySelector("[data-colempty]");
  const groups = [...body.querySelectorAll("[data-group]")];
  const chips = new Map([...document.querySelectorAll("[data-chip]")].map((a) => [a.dataset.chip, a]));

  // The bar sticks just under the site header, whose height differs by screen size.
  const header = document.querySelector(".site-h");
  const bar = document.querySelector("[data-colbar]");
  const setHd = () => {
    const st = document.documentElement.style;
    if (header) st.setProperty("--hd", `${header.offsetHeight - 1}px`);
    if (bar) st.setProperty("--cb", `${bar.offsetHeight}px`);
  };
  setHd();
  addEventListener("resize", setHd, { passive: true });

  /* ---------- filter ---------- */
  let frame = 0;
  function filter() {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const g of groups) {
      let n = 0;
      g.querySelectorAll("[data-f]").forEach((el) => {
        const ok = words.every((w) => el.dataset.f.includes(w));
        el.hidden = !ok;
        if (ok) n++;
      });
      g.hidden = n === 0;
      const ct = g.querySelector("h2 .ct");
      if (ct) ct.textContent = words.length ? `${n}/${g.querySelectorAll("[data-f]").length}` : String(g.querySelectorAll("[data-f]").length);
      chips.get(g.id)?.parentElement.toggleAttribute("hidden", n === 0);
      shown += n;
    }
    empty.hidden = shown > 0;
    // Typing while scrolled deep into the page: go back up so the first matches sit just under the bar.
    const top = (empty.hidden ? body : empty).getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 12;
    if (top < 0) window.scrollBy(0, top);
  }
  input?.addEventListener("input", () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(filter); });
  document.querySelector("[data-colclear]")?.addEventListener("click", () => { input.value = ""; filter(); input.focus(); });
  // Esc clears the filter first.
  input?.addEventListener("keydown", (e) => { if (e.key === "Escape" && input.value) { e.preventDefault(); input.value = ""; filter(); } });

  /* ---------- the group in view ---------- */
  if (!chips.size) return;
  const grid = body.querySelector(".colgrid");
  let last = "", spy = 0;
  const mark = () => {
    spy = 0;
    const line = bar.getBoundingClientRect().bottom + 48;
    const shown = groups.filter((g) => !g.hidden);
    let cur;
    if (grid && getComputedStyle(grid).columnCount !== "1") {
      // Groups side by side in columns: mark every group on screen.
      cur = shown.filter((g) => { const r = g.getBoundingClientRect(); return r.bottom > line && r.top < innerHeight; });
    } else {
      // Groups stacked: the current one is the last whose top has passed a line just under the sticky bar.
      let c = shown[0];
      for (const g of shown) if (g.getBoundingClientRect().top <= line) c = g;
      cur = c ? [c] : [];
    }
    const key = cur.map((g) => g.id).join(" ");
    if (key === last) return;
    last = key;
    chips.forEach((a, id) => (cur.some((g) => g.id === id) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    // On a phone the chips are one sideways-scrolling row: bring the current one into it.
    const a = cur[0] && chips.get(cur[0].id), ul = a && a.closest("ul");
    if (ul && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: a.parentElement.offsetLeft - 16, behavior: "smooth" });
  };
  const queue = () => { if (!spy) spy = requestAnimationFrame(mark); };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue, { passive: true });
  input?.addEventListener("input", queue);
  mark();
}
