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

/** Wrap the search's words in <mark> wherever a word starts with one, accents ignored ("gap"
    marks "gấp"). Takes and returns HTML: tags and entities are left alone. Words are folded;
    one-letter words are skipped (they would mark every "a"). */
export function markWords(html, words) {
  const ws = [...new Set(words || [])].filter((w) => w && w.length > 1).sort((a, b) => b.length - a.length);
  if (!ws.length) return html;
  const isW = (c) => /[a-z0-9]/.test(c);
  return String(html).split(/(<[^>]*>|&[#\w]+;)/).map((seg, i) => {
    if (i % 2 || !seg) return seg;
    const ch = [...seg];
    const fc = ch.map((c) => fold(c)[0] || " ");
    let out = "";
    for (let j = 0; j < ch.length;) {
      if (isW(fc[j]) && (j === 0 || !isW(fc[j - 1]))) {
        const w = ws.find((x) => fc.slice(j, j + x.length).join("") === x);
        if (w) { out += `<mark>${ch.slice(j, j + w.length).join("")}</mark>`; j += w.length; continue; }
      }
      out += ch[j++];
    }
    return out;
  }).join("");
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
