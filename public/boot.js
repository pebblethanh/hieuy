/* Runs before the page paints: theme, "js" class, and the headword morph between pages. */
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  try {
    var t = localStorage.getItem("hieuy-theme");
    if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) d.dataset.theme = "dark";
    // Welcome-page scene (see src/lib/scenes): known names only.
    var s = localStorage.getItem("hieuy-scene");
    if (/^(hanoi|hoian|paris|newyork|london|none)$/.test(s || "")) d.dataset.scene = s;
    // The welcome page's scene sketches itself in once a visit (home.js); hide it until then.
    if (location.pathname === "/" && !sessionStorage.getItem("hieuy-sketched") && !matchMedia("(prefers-reduced-motion: reduce)").matches) d.classList.add("sk-pre");
  } catch (e) {}
  // browser toolbar colour matches the page (updated again on every switch, in core.js)
  if (d.dataset.theme === "dark") {
    var m = document.querySelector("meta[name=theme-color]");
    if (m) m.setAttribute("content", "#0b0c10");
  }
  // Coming back from an entry page: give its row the same transition name as the entry's
  // headword, so the browser animates one into the other.
  addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return;
    var id = null;
    try { id = sessionStorage.getItem("hieuy-hw"); } catch (_) {}
    if (!id || document.querySelector(".entry")) return;
    var el = document.querySelector('[data-hwid="' + id.replace(/["\\]/g, "") + '"]');
    if (!el) return;
    el.style.viewTransitionName = "hw";
    e.viewTransition.finished.finally(function () { el.style.viewTransitionName = ""; });
  });
})();
