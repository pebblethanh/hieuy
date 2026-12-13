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

/** An example written as a dialogue ("Thanks! — Anytime."): its lines as [english, vietnamese]
    pairs, or null for an ordinary sentence. Both languages must split the same way, and every
    line but the last must end like a sentence, so a dash inside one sentence doesn't count. */
export function turns(en, vi) {
  const a = en.split(" — "), b = vi.split(" — ");
  if (a.length < 2 || a.length !== b.length) return null;
  const ends = (s) => /[.?!…][”"’)]*$/.test(s.trim());
  if (!a.slice(0, -1).every(ends) || !b.slice(0, -1).every(ends)) return null;
  return a.map((x, i) => [x.trim(), b[i].trim()]);
}
