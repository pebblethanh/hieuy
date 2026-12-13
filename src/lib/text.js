/* Small text helpers shared by the build (Astro pages) and the browser. */

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Lowercase, strip Vietnamese diacritics (đ → d), so "khong gap" finds "không gấp". */
export function fold(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
}

/** fold() and turn punctuation into spaces, collapsing runs: "How's it going?" → "hows it going". */
export function norm(s) {
  return fold(s).replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function slugify(s) {
  return norm(s).replace(/ /g, "-").slice(0, 60).replace(/-+$/, "");
}

export function num(i) {
  return (i < 9 ? "0" : "") + (i + 1);
}
