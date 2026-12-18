/* Checks the dictionary (categories + entries). Used by the build and `npm run check-content`.
   Returns a list of human-readable problems; empty means the data is fine. */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validatePhrases(data) {
  const errs = [];
  if (!data || !Array.isArray(data.categories) || !Array.isArray(data.entries)) return ["File must have `categories` and `entries` arrays."];
  const cats = new Set();
  data.categories.forEach((c, i) => {
    const at = `categories[${i}]`;
    if (!c.id || !ID.test(c.id)) errs.push(`${at}: id "${c.id}" must be lowercase letters, digits and dashes.`);
    if (cats.has(c.id)) errs.push(`${at}: duplicate category id "${c.id}".`);
    cats.add(c.id);
    if (!c.name || typeof c.name !== "string") errs.push(`${at}: missing name.`);
  });
  const ids = new Set(), slugs = new Set();
  data.entries.forEach((e, i) => {
    const at = `entries[${i}] (${e.id || "no id"})`;
    const str = (k, req = true) => {
      if (e[k] == null || e[k] === "") { if (req) errs.push(`${at}: missing "${k}".`); return; }
      if (typeof e[k] !== "string") errs.push(`${at}: "${k}" must be text.`);
    };
    if (!e.id || !ID.test(e.id)) errs.push(`${at}: id must be lowercase letters, digits and dashes.`);
    if (ids.has(e.id)) errs.push(`${at}: duplicate id.`);
    ids.add(e.id);
    if (!e.slug || !SLUG.test(e.slug)) errs.push(`${at}: slug "${e.slug}" must be lowercase letters, digits and dashes.`);
    if (slugs.has(e.slug)) errs.push(`${at}: duplicate slug "${e.slug}".`);
    slugs.add(e.slug);
    if (!cats.has(e.c)) errs.push(`${at}: unknown category "${e.c}".`);
    if (e.t !== "c" && e.t !== "w") errs.push(`${at}: t must be "c" (cụm từ) or "w" (từ).`);
    if (![1, 2, 3].includes(e.r)) errs.push(`${at}: r (register) must be 1, 2 or 3.`);
    if (e.adv != null && ![true, false, 0, 1].includes(e.adv)) errs.push(`${at}: adv must be 1 (nâng cao) or left out.`);
    str("en"); str("vi"); str("use"); str("ipa", false);
    if (e.ipa && !/^\/.+\/$/.test(e.ipa)) errs.push(`${at}: ipa should be wrapped in slashes, like /ˈtʃek/.`);
    if (!Array.isArray(e.ex) || !e.ex.length) errs.push(`${at}: needs at least one example.`);
    else e.ex.forEach((x, j) => {
      if (!Array.isArray(x) || x.length !== 2 || !x[0] || !x[1]) errs.push(`${at}: example ${j + 1} must be [English, Tiếng Việt].`);
    });
    if (!Array.isArray(e.sim)) errs.push(`${at}: sim must be a list (can be empty).`);
    if (e.alts != null && (!Array.isArray(e.alts) || e.alts.some((a) => typeof a !== "string" || !a.trim())))
      errs.push(`${at}: alts must be a list of Vietnamese phrases.`);
    // Collections (src/lib/collections.js). Unknown collection names are allowed here and simply
    // not shown, like an unknown subtopic; the content script is the strict one.
    if (e.cols != null && (!Array.isArray(e.cols) || e.cols.some((x) => typeof x !== "string" || !/^[a-z0-9]+\/[a-z0-9]+$/.test(x))))
      errs.push(`${at}: cols must be a list like ["thanhngu/de"].`);
    if (e.items != null && (!Array.isArray(e.items) || e.items.some((x) => !x || typeof x.w !== "string" || !x.w || typeof x.vi !== "string")))
      errs.push(`${at}: items must be a list of { w, vi, ... }.`);
    if (e.mistakes != null && (!Array.isArray(e.mistakes) || e.mistakes.some((m) => !Array.isArray(m) || m.length !== 3 || m.some((v) => typeof v !== "string" || !v))))
      errs.push(`${at}: mistakes must be a list of [wrong, right, why].`);
  });
  return errs;
}
