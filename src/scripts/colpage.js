/* A collection page (src/pages/bo-suu-tap/[slug].astro): the group chips stay at the top while you
   scroll and mark the group in view. */

export function init() {
  const body = document.querySelector("[data-colpage]");
  const bar = document.querySelector("[data-colbar]");
  if (!body || !bar) return;
  const groups = [...body.querySelectorAll("[data-group]")];
  const chips = new Map([...bar.querySelectorAll("[data-chip]")].map((a) => [a.dataset.chip, a]));

  // The bar sticks just under the site header, whose height differs by screen size; a chip's
  // group lands just under the bar.
  const header = document.querySelector(".site-h");
  const setSizes = () => {
    const st = document.documentElement.style;
    if (header) st.setProperty("--hd", `${header.offsetHeight - 1}px`);
    st.setProperty("--cb", `${bar.offsetHeight}px`);
  };

  // The current group is the last whose top has passed a line just under the bar.
  let last = null, frame = 0;
  const mark = () => {
    frame = 0;
    const line = bar.getBoundingClientRect().bottom + 48;
    let cur = groups[0];
    for (const g of groups) if (g.getBoundingClientRect().top <= line) cur = g;
    if (!cur || cur === last) return;
    last = cur;
    chips.forEach((a, id) => (id === cur.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    // On a phone the chips are one sideways-scrolling row: bring the current one into it.
    const a = chips.get(cur.id), ul = a && a.closest("ul");
    if (ul && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: a.parentElement.offsetLeft - 16, behavior: "smooth" });
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(mark); };
  setSizes();
  addEventListener("resize", () => { setSizes(); queue(); }, { passive: true });
  addEventListener("scroll", queue, { passive: true });
  mark();
}
