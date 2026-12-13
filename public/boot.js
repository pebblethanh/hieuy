/* Runs before the page paints: theme, "js" class, and the headword morph between pages. */
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  try {
    var t = localStorage.getItem("hieuy-theme");
    if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) d.dataset.theme = "dark";
  } catch (e) {}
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
