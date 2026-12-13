// Edit the dictionary in a spreadsheet.
//
//   npm run export-csv                 writes phrases.csv (open it in Google Sheets or Excel)
//   npm run import-csv -- phrases.csv  merges the sheet back into data/phrases.json
//
// Columns: id, slug, category, kind (c = cụm từ, w = từ), register (1 thân mật, 2 trung tính,
// 3 trang trọng), advanced (1 or empty), en, ipa, vi, use, ex1_en, ex1_vi … ex3_en, ex3_vi,
// similar (several, separated by " | ").
// New row: leave id and slug empty and they are made for you. Rows are matched by id, so
// existing links and saved favourites keep working. Removing a row from the sheet does NOT
// delete the entry (people may have saved it); delete it from data/phrases.json on purpose.
// Nothing is written if any row has a problem; the problems are listed instead.
import { readFile, writeFile } from "node:fs/promises";
import { validatePhrases } from "../src/lib/validate.js";
import { slugify } from "../src/lib/text.js";

const JSON_PATH = new URL("../data/phrases.json", import.meta.url);
const COLS = ["id", "slug", "category", "kind", "register", "advanced", "en", "ipa", "vi", "use",
  "ex1_en", "ex1_vi", "ex2_en", "ex2_vi", "ex3_en", "ex3_vi", "similar"];

function toCsv(rows) {
  const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const [, , cmd, file = "phrases.csv"] = process.argv;
const data = JSON.parse(await readFile(JSON_PATH, "utf8"));

if (cmd === "export") {
  const rows = [COLS].concat(data.entries.map((e) => [
    e.id, e.slug, e.c, e.t, e.r, e.adv ? 1 : "", e.en, e.ipa || "", e.vi, e.use,
    ...[0, 1, 2].flatMap((i) => (e.ex[i] ? e.ex[i] : ["", ""])), (e.sim || []).join(" | "),
  ]));
  await writeFile(file, toCsv(rows));
  console.log(`Wrote ${data.entries.length} entries to ${file}`);
} else if (cmd === "import") {
  const rows = parseCsv(await readFile(file, "utf8"));
  const head = rows.shift().map((h) => h.trim().toLowerCase());
  const missing = COLS.filter((c) => !head.includes(c) && !["id", "slug", "ipa", "advanced", "ex2_en", "ex2_vi", "ex3_en", "ex3_vi", "similar"].includes(c));
  if (missing.length) { console.error("Missing columns: " + missing.join(", ")); process.exit(1); }
  const get = (r, c) => { const i = head.indexOf(c); return i < 0 ? "" : (r[i] || "").trim(); };
  const byId = new Map(data.entries.map((e) => [e.id, e]));
  const slugs = new Set(data.entries.map((e) => e.slug));
  let added = 0, changed = 0;
  for (const r of rows) {
    const c = get(r, "category");
    let id = get(r, "id");
    const old = id ? byId.get(id) : null;
    if (!id) {
      let n = data.entries.filter((e) => e.c === c).length + 1;
      while (byId.has(`${c}-${String(n).padStart(2, "0")}`)) n++;
      id = `${c}-${String(n).padStart(2, "0")}`;
    }
    let slug = get(r, "slug") || (old && old.slug);
    if (!slug) { const base = slugify(get(r, "en")) || id; slug = base; let k = 2; while (slugs.has(slug)) slug = `${base}-${k++}`; }
    slugs.add(slug);
    const ex = [1, 2, 3].map((i) => [get(r, `ex${i}_en`), get(r, `ex${i}_vi`)]).filter((x) => x[0] || x[1]);
    // same key order as the existing file, so diffs only show real changes
    const e = { id, slug, c, t: get(r, "kind"), r: Number(get(r, "register")) };
    if (["1", "true", "x", "yes", "có"].includes(get(r, "advanced").toLowerCase())) e.adv = 1;
    e.en = get(r, "en");
    if (get(r, "ipa")) e.ipa = get(r, "ipa");
    Object.assign(e, { vi: get(r, "vi"), use: get(r, "use"), ex,
      sim: get(r, "similar") ? get(r, "similar").split("|").map((s) => s.trim()).filter(Boolean) : [] });
    if (old) { if (JSON.stringify(old) !== JSON.stringify(e)) { Object.keys(old).forEach((k) => delete old[k]); Object.assign(old, e); changed++; } }
    else { data.entries.push(e); byId.set(id, e); added++; }
  }
  const errs = validatePhrases(data);
  if (errs.length) { console.error(`Not saved. ${errs.length} problem(s):\n  ` + errs.join("\n  ")); process.exit(1); }
  await writeFile(JSON_PATH, JSON.stringify(data, null, 1) + "\n");
  console.log(`data/phrases.json: ${added} added, ${changed} changed, ${data.entries.length} total.`);
} else {
  console.log("Usage: node scripts/phrases-csv.mjs export [file.csv] | import [file.csv]");
}
