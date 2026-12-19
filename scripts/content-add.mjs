// Adds a batch of phrases to the dictionary: new topics and new entries in existing topics.
//   node scripts/content-add.mjs supabase/content/batch-2.mjs supabase/migrations/20261216_more_phrases.sql
//
// A batch file exports
//   topics: [[id, name, afterId], ...]   new topics, each placed after an existing (or new) one
//   add:    { topicId: [entry, ...] }   new entries, same fields as supabase/content/everyday-a.mjs,
//           plus s: the subtopic id from src/lib/subs.js. Optional: cols, the collections it is in
//           ["thanhngu/de", ...] (src/lib/collections.js), and mistakes [[wrong, right, why], ...].
//           A collection's own items go under the collection's id (a hidden category, listed in
//           topics like any other): no s, but cols must name that collection. Set-shaped
//           collections (ladder, family, compare) also give items: [{ w, ipa, vi, ex, ... }].
//   fix:    { entryId: { field: value } }  corrections to entries already in the dictionary (same
//           field names; also slug). Supabase only takes a correction where the field still holds
//           the value this script saw, so an edit made by hand in the Table Editor is never overwritten.
//
// It starts from tests/fixtures/phrases.json (what Supabase holds now), numbers new entries after
// the last id in each topic (suckhoe-09, suckhoe-10, ...), checks everything, then writes one SQL
// migration to run in Supabase and refreshes the fixture. Safe to run again: an entry whose English
// is already in that topic keeps its id, so the output does not change. Fails, writing nothing,
// on any problem: validator errors, an English phrase that already exists elsewhere, bad fields.
import { readFile, writeFile, readdir, unlink } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { slugify, norm } from "../src/lib/text.js";
import { validatePhrases } from "../src/lib/validate.js";
import { isSub } from "../src/lib/subs.js";
import { colById, parseCol, hasSlots } from "../src/lib/collections.js";

const [batchArg, outArg] = process.argv.slice(2);
if (!batchArg || !outArg) {
  console.error("Usage: node scripts/content-add.mjs <batch.mjs> <migration.sql>");
  process.exit(1);
}
const FIXTURE = new URL("../tests/fixtures/phrases.json", import.meta.url);
const batch = await import(pathToFileURL(path.resolve(batchArg)).href);
const topics = batch.topics || [];
const add = batch.add || {};
const fix = batch.fix || {};
const base = JSON.parse(await readFile(FIXTURE, "utf8"));
const problems = [];
// Entries an earlier run of this batch added: the ids in the migration it wrote. Only these may be
// updated or dropped by a re-run; any other phrase already in the dictionary is a duplicate.
// A large batch was written in parts (name-1.sql, name-2.sql…; see PART_MAX below): read them all.
const outDir = path.dirname(path.resolve(outArg)), outName = path.basename(outArg).replace(/\.sql$/, "");
const prevFiles = (await readdir(outDir).catch(() => []))
  .filter((f) => f === `${outName}.sql` || new RegExp(`^${outName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d+\\.sql$`).test(f))
  .sort((x, y) => (+x.match(/-(\d+)\.sql$/)?.[1] || 0) - (+y.match(/-(\d+)\.sql$/)?.[1] || 0))
  .map((f) => path.join(outDir, f));
const prevSql = (await Promise.all(prevFiles.map((f) => readFile(f, "utf8")))).join("\n");
// Newer files list them in a "-- entry ids:" comment; older ones have them in the insert rows.
const ours = new Set([
  ...[...prevSql.matchAll(/^\s*\('([a-z0-9]+-\d+)', '/gm)].map((m) => m[1]),
  ...[...prevSql.matchAll(/^-- entry ids: (.*)$/gm)].flatMap((m) => m[1].trim().split(/\s+/)),
]);

// Corrections an earlier run wrote: keep the value each field had before it, so a re-run (which
// starts from the corrected fixture) writes the same SQL.
const prevOld = new Map();
for (const m of prevSql.matchAll(/decode\('\n([A-Za-z0-9+/=\n]+)\n', 'base64'\)/g)) {
  const list = JSON.parse(Buffer.from(m[1].replace(/\n/g, ""), "base64").toString("utf8"));
  for (const r of list) if (r.col) prevOld.set(`${r.id}.${r.col}`, r.old);
}

// ---- topics: keep the current order, put each new one after its neighbour
const order = base.categories.map((c) => ({ ...c }));
for (const [id, name, after] of topics) {
  const have = order.find((c) => c.id === id);
  if (have) { have.name = name; continue; } // already added by an earlier run
  const at = order.findIndex((c) => c.id === after);
  if (at < 0) { problems.push(`Topic ${id}: "${after}" (the topic to put it after) doesn't exist.`); continue; }
  order.splice(at + 1, 0, { id, name });
}
const known = new Set(order.map((c) => c.id));
const newTopics = topics.map(([id]) => id);

// ---- entries
const entries = base.entries.map((e) => ({ ...e }));
const slugs = new Set(entries.map((e) => e.slug));
const enWhere = new Map(entries.map((e) => [norm(e.en), e]));
const fresh = []; // every entry of this batch, with its id (SQL inserts skip ids that exist)
const FIELDS = ["t", "r", "en", "vi", "alts", "use", "ex", "sim"];
// Fields each member of a set needs, by the collection's shape (see src/lib/collections.js).
const ITEM_FIELDS = { ladder: ["lvl", "note"], family: ["pos"], compare: ["rule"] };
function checkCols(at, x, home) {
  const out = [];
  if (x.cols != null && !Array.isArray(x.cols)) return [`${at}: cols must be a list like ["thanhngu/de"].`];
  for (const tag of x.cols || []) if (!parseCol(tag)) out.push(`${at}: "${tag}" is not a collection/group (src/lib/collections.js).`);
  if (home && !(x.cols || []).some((t) => t.startsWith(home.id + "/"))) out.push(`${at}: cols must name its own collection (${home.id}/<group>).`);
  const shape = home ? home.shape : "phrase";
  if (shape === "phrase" && x.items != null) out.push(`${at}: only set-shaped collections have items.`);
  if (shape !== "phrase") {
    if (!Array.isArray(x.items) || x.items.length < 2) out.push(`${at}: a ${shape} needs at least 2 items.`);
    else x.items.forEach((it, j) => {
      for (const k of ["w", "ipa", "vi", "ex", ...ITEM_FIELDS[shape]]) if (it[k] == null || it[k] === "") out.push(`${at}: item ${j + 1} is missing ${k}.`);
      if (it.ex && (!Array.isArray(it.ex) || it.ex.length !== 2 || !it.ex[0] || !it.ex[1])) out.push(`${at}: item ${j + 1}: ex must be [English, Tiếng Việt].`);
      if (shape === "ladder" && !(it.lvl >= 1 && it.lvl <= 5)) out.push(`${at}: item ${j + 1}: lvl must be 1–5.`);
      if (shape === "ladder" && j && it.lvl < x.items[j - 1].lvl) out.push(`${at}: item ${j + 1}: a ladder goes from weak to strong (lvl ${x.items[j - 1].lvl} before ${it.lvl}).`);
      if (shape === "family" && !["v", "n", "adj", "adv"].includes(it.pos)) out.push(`${at}: item ${j + 1}: pos must be v, n, adj or adv.`);
    });
  }
  // A headword needs IPA, except a set (each word has its own) or a pattern with [slots].
  if (!x.ipa && shape === "phrase" && !hasSlots(x.en)) out.push(`${at}: missing ipa.`);
  if (x.mistakes != null && (!Array.isArray(x.mistakes) || x.mistakes.some((m) => !Array.isArray(m) || m.length !== 3 || m.some((v) => !v))))
    out.push(`${at}: mistakes must be [[wrong, right, why], ...].`);
  return out;
}
for (const [cat, list] of Object.entries(add)) {
  if (!known.has(cat)) { problems.push(`Unknown topic "${cat}" in add (list it in topics first).`); continue; }
  let last = Math.max(0, ...entries.filter((e) => e.c === cat).map((e) => +(e.id.match(/-(\d+)$/) || [0, 0])[1]));
  const seen = new Set();
  for (const x of list) {
    const key = norm(x.en);
    const at = `${cat}: "${x.en}"`;
    if (seen.has(key)) { problems.push(`${at} appears twice in this batch.`); continue; }
    seen.add(key);
    for (const k of FIELDS) if (x[k] == null) problems.push(`${at}: missing ${k}.`);
    if (!Array.isArray(x.alts) || x.alts.length < 2) problems.push(`${at}: give at least 2 Vietnamese alternatives.`);
    if (!Array.isArray(x.ex) || x.ex.length < 2) problems.push(`${at}: give 2 examples.`);
    if (!Array.isArray(x.sim) || x.sim.length < 1) problems.push(`${at}: give at least 1 similar phrase.`);
    const home = colById(cat);
    if (home && x.s != null) problems.push(`${at}: collection items have no subtopic (s); the group is in cols.`);
    if (!home && x.s != null && !isSub(cat, x.s)) problems.push(`${at}: "${x.s}" is not a subtopic of ${cat} (src/lib/subs.js).`);
    problems.push(...checkCols(at, x, home));
    const old = enWhere.get(key);
    let e;
    if (old && ours.has(old.id) && old.c === cat) e = old; // added by an earlier run of this batch
    else if (old) { problems.push(`${at} already exists in topic ${old.c} (${old.id}).`); continue; }
    else {
      let slug = slugify(x.en), n = 2;
      while (slugs.has(slug)) slug = `${slugify(x.en)}-${n++}`;
      slugs.add(slug);
      e = { id: `${cat}-${String(++last).padStart(2, "0")}`, slug, c: cat };
      entries.push(e);
      enWhere.set(key, e);
    }
    Object.assign(e, { t: x.t, r: x.r });
    if (x.adv) e.adv = 1; else delete e.adv;
    Object.assign(e, { en: x.en, ipa: x.ipa, vi: x.vi, alts: x.alts, use: x.use, ex: x.ex, sim: x.sim });
    if (!x.ipa) delete e.ipa;
    if (x.s) e.s = x.s; else delete e.s;
    for (const k of ["cols", "items", "mistakes"]) { if (x[k] && x[k].length) e[k] = x[k]; else delete e[k]; }
    fresh.push(e);
  }
}

// ---- corrections to entries already in the dictionary
const COL = { slug: "slug", t: "kind", r: "register", adv: "advanced", en: "en", ipa: "ipa", vi: "vi", alts: "vi_alts",
  use: "use_note", ex: "examples", sim: "similar_phrases", s: "sub", cols: "cols", items: "items", mistakes: "mistakes" };
const colValue = (e, k) => (k === "adv" ? !!e.adv : k === "alts" || k === "cols" ? e[k] || [] : e[k] ?? null);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fixRows = [];
for (const [id, change] of Object.entries(fix)) {
  const e = entries.find((x) => x.id === id);
  if (!e) { problems.push(`fix ${id}: no such entry.`); continue; }
  if (fresh.includes(e)) { problems.push(`fix ${id}: it is added by this batch, change it there.`); continue; }
  for (const [k, v] of Object.entries(change)) {
    if (!COL[k]) { problems.push(`fix ${id}: unknown field ${k}.`); continue; }
    const old = prevOld.has(`${id}.${COL[k]}`) ? prevOld.get(`${id}.${COL[k]}`) : colValue(e, k);
    if (same(old, v)) { problems.push(`fix ${id}.${k}: the new value is the same as the old one.`); continue; }
    if (k === "en") {
      const other = enWhere.get(norm(v));
      if (other && other !== e) { problems.push(`fix ${id}: "${v}" already exists (${other.id}).`); continue; }
      enWhere.delete(norm(e.en));
      enWhere.set(norm(v), e);
    }
    if (k === "slug") {
      if (v !== slugify(v) || entries.some((x) => x !== e && x.slug === v)) { problems.push(`fix ${id}: bad or taken slug "${v}".`); continue; }
    }
    if (k === "s" && !isSub(e.c, v)) { problems.push(`fix ${id}: "${v}" is not a subtopic of ${e.c}.`); continue; }
    if (k === "cols") {
      const bad = checkCols(`fix ${id}`, { ...e, cols: v }, colById(e.c));
      if (bad.length) { problems.push(...bad); continue; }
    }
    if (k === "adv") { if (v) e.adv = 1; else delete e.adv; }
    else if (["cols", "items", "mistakes"].includes(k) && !(v && v.length)) delete e[k];
    else e[k] = v;
    fixRows.push({ id, col: COL[k], old, new: v });
  }
}

// An entry an earlier run added but the batch no longer has: take it out of the fixture.
const keep = new Set(fresh.map((e) => e.id));
const dropped = entries.filter((e) => ours.has(e.id) && !keep.has(e.id)).map((e) => e.id);
if (dropped.length) console.warn(`Dropped from the fixture (no longer in the batch): ${dropped.join(", ")}. Delete them in Supabase if the old migration already ran.`);
entries.splice(0, entries.length, ...entries.filter((e) => !dropped.includes(e.id)));
const catOrder = new Map(order.map((c, i) => [c.id, i]));
const num = (e) => +(e.id.match(/-(\d+)$/) || [0, 0])[1];
const after = {
  categories: order,
  entries: entries.slice().sort((a, b) => catOrder.get(a.c) - catOrder.get(b.c) || num(a) - num(b)),
};
problems.push(...validatePhrases(after));
if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

// ---- SQL
// The entries go in as one base64 block of JSON that Postgres decodes itself, so none of the
// dictionary's text appears in the SQL: the Supabase SQL Editor can't misread a quote, a
// semicolon or a phrase like "into something" in it.
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const rows = (list) => list.join(",\n  ");
const counts = Object.entries(add).map(([c, l]) => `${c} +${l.length}`).join(", ");
const payload = fresh.map((e) => ({
  id: e.id, slug: e.slug, category_id: e.c, kind: e.t, register: e.r, advanced: !!e.adv, en: e.en, ipa: e.ipa,
  vi: e.vi, vi_alts: e.alts || [], use_note: e.use, examples: e.ex, similar_phrases: e.sim, sort: num(e) * 10, sub: e.s || null,
  cols: e.cols || [], items: e.items || null, mistakes: e.mistakes || null,
}));
const b64of = (x) => Buffer.from(JSON.stringify(x), "utf8").toString("base64").match(/.{1,100}/g).join("\n");
const fixIds = [...new Set(fixRows.map((r) => r.id))];
// The value of a field as JSON, to compare with a correction's old and new values.
const now = `case f.col ${Object.values(COL).map((c) => `when '${c}' then coalesce(to_jsonb(e.${c}), 'null')`).join(" ")} end`;
// A large batch goes out in numbered parts (name-1.sql, name-2.sql…): the Supabase SQL Editor
// refuses a query much over about 1 MB, and batch 8 was 1.3 MB. Each part is a transaction of
// its own with its own check row. The topics go in part 1; the new entries, then the corrections,
// are shared out in order; only the last part fires the rebuild. A batch that fits stays one file.
const PART_MAX = 400_000;
const fixSqlOf = (fixes) => {
  if (!fixes.length) return "";
  const ids = new Set(fixes.map((r) => r.id)).size;
  return `
-- Corrections (${fixes.length} fields in ${ids} entries). Each field changes only if it still
-- holds the value this was written against, so your own edits in the Table Editor stay.
drop table if exists hieuy_fix;
create temp table hieuy_fix as
-- A JSON null comes out of jsonb_to_recordset as SQL NULL; keep it as JSON 'null' so it compares.
select id, col, coalesce(old, 'null') as old, coalesce(new, 'null') as new from jsonb_to_recordset(convert_from(decode('
${b64of(fixes)}
', 'base64'), 'UTF8')::jsonb) as x(id text, col text, old jsonb, new jsonb);
${["slug", "kind", "en", "ipa", "vi", "use_note", "sub"].map((c) => `
update entries e set ${c} = f.new #>> '{}' from hieuy_fix f where f.id = e.id and f.col = '${c}' and coalesce(to_jsonb(e.${c}), 'null') = f.old;`).join("")}
update entries e set register = (f.new #>> '{}')::int from hieuy_fix f where f.id = e.id and f.col = 'register' and to_jsonb(e.register) = f.old;
update entries e set advanced = (f.new #>> '{}')::boolean from hieuy_fix f where f.id = e.id and f.col = 'advanced' and to_jsonb(e.advanced) = f.old;
update entries e set vi_alts = array(select jsonb_array_elements_text(f.new)) from hieuy_fix f where f.id = e.id and f.col = 'vi_alts' and to_jsonb(e.vi_alts) = f.old;
update entries e set similar_phrases = array(select jsonb_array_elements_text(f.new)) from hieuy_fix f where f.id = e.id and f.col = 'similar_phrases' and to_jsonb(e.similar_phrases) = f.old;
update entries e set examples = f.new from hieuy_fix f where f.id = e.id and f.col = 'examples' and e.examples = f.old;
update entries e set cols = array(select jsonb_array_elements_text(f.new)) from hieuy_fix f where f.id = e.id and f.col = 'cols' and to_jsonb(e.cols) = f.old;
update entries e set items = nullif(f.new, 'null') from hieuy_fix f where f.id = e.id and f.col = 'items' and coalesce(e.items, 'null') = f.old;
update entries e set mistakes = nullif(f.new, 'null') from hieuy_fix f where f.id = e.id and f.col = 'mistakes' and coalesce(e.mistakes, 'null') = f.old;
`;
};
// A batch of fixes alone (batch 8) has no new entries, so no id lines.
const idLines = (fresh.map((e) => e.id).join(" ").match(/.{1,96}(\s|$)/g) || []).map((l) => `-- entry ids: ${l.trim()}`).join("\n");
// `id in ()` is a syntax error, so a part with no new entries counts none.
const inBatch = (ents) => ents.length ? `id in (${ents.map((e) => q(e.id)).join(", ")})` : "false";
const head = [fresh.length ? `${fresh.length} more phrases` : "", fixRows.length ? `corrections to ${fixIds.length}` : ""].filter(Boolean).join(", ");
/** One SQL file: part `part` of `parts` (1 of 1 for a batch that fits), with these new entries
    (indexes into fresh and payload) and these corrections. */
const build = ({ ents, fixes }, part, parts) => {
  const first = part === 1, last = part === parts, n = ents.length;
  const mine = ents.map((i) => fresh[i]);
  return `-- HieuRoi: ${head}${newTopics.length ? ` and ${newTopics.length} new topic${newTopics.length > 1 ? "s" : ""} (${newTopics.join(", ")})` : ""}${parts > 1 ? `, part ${part} of ${parts}` : ""}.
${parts > 1 ? `-- Run the ${parts} parts in order, each once, in Supabase → SQL Editor (one file is too large for it).
-- Each is safe to run again: rows that already exist are left alone.` : `-- Run once in Supabase → SQL Editor. Safe to run again: rows that already exist are left alone.`}
-- Generated by scripts/content-add.mjs from ${path.relative(process.cwd(), path.resolve(batchArg))}; edit that, not this file.
${n && n === fresh.length ? `-- ${counts}
-- The entries are in the base64 block below (JSON); the batch file above is the readable copy.
` : n ? `-- ${counts}: new entries ${ents[0] + 1}–${ents[n - 1] + 1} of ${fresh.length} are in this part${fixes.length ? ", then corrections" : ""}.
-- The entries are in the base64 block below (JSON); the batch file above is the readable copy.
` : fresh.length ? `-- The new entries are in earlier parts; this part has corrections only.
` : `-- No new entries: only corrections, each applied where the field still holds its old value.
`}-- The site rebuilds once at the end${parts > 1 ? " of the last part" : ""} (if the rebuild trigger is installed).
${first ? idLines : ""}

begin;

-- Each entry's subtopic (see src/lib/subs.js); added December 2026, harmless to repeat.
alter table entries add column if not exists sub text;
-- Collections (see src/lib/collections.js): the collections an entry is in, the words of a set,
-- and common mistakes. Added December 2026, harmless to repeat.
alter table entries add column if not exists cols text[] not null default '{}';
alter table entries add column if not exists items jsonb;
alter table entries add column if not exists mistakes jsonb;

-- One rebuild at the end instead of one per statement.
alter table entries disable trigger user;
alter table categories disable trigger user;
${first ? `
-- Topics: add the new ones, and renumber all so they show in this order.
insert into categories (id, name, sort) values
  ${rows(order.map((c, i) => `(${q(c.id)}, ${q(c.name)}, ${i})`))}
on conflict (id) do update set sort = excluded.sort;
` : ""}${n || (first && !fresh.length) ? `
insert into entries (id, slug, category_id, kind, register, advanced, en, ipa, vi, vi_alts, use_note, examples, similar_phrases, sort, sub, cols, items, mistakes)
select id, slug, category_id, kind, register, advanced, en, ipa, vi, vi_alts, use_note, examples, similar_phrases, sort, sub, cols, nullif(items, 'null'), nullif(mistakes, 'null')
from jsonb_to_recordset(convert_from(decode('
${b64of(ents.map((i) => payload[i]))}
', 'base64'), 'UTF8')::jsonb) as x(id text, slug text, category_id text, kind text, register int, advanced boolean, en text, ipa text,
  vi text, vi_alts text[], use_note text, examples jsonb, similar_phrases text[], sort int, sub text, cols text[], items jsonb, mistakes jsonb)
on conflict (id) do nothing;
` : ""}${fixSqlOf(fixes)}
alter table entries enable trigger user;
alter table categories enable trigger user;
${last ? `-- fires the rebuild once (no rows change)
update entries set sort = sort where false;
` : `-- (the last part fires the rebuild)
`}
commit;

${fixes.length ? `-- Check: should say ${n}, ${fixes.length} and ${fixes.length}. If fixes_applied is lower, some
-- fields had been edited by hand since and were left as they are.
select (select count(*) from entries where ${inBatch(mine)}) as phrases_in_this_batch,
  (select count(*) from hieuy_fix f join entries e on e.id = f.id where ${now} = f.new) as fixes_applied,
  (select count(*) from hieuy_fix) as fixes_total;
` : `-- Check: should say ${n}.
select count(*) as phrases_in_this_batch from entries where ${inBatch(mine)};
`}`;
};
// Share the new entries, then the corrections, out so each part stays under PART_MAX.
const all = { ents: fresh.map((_, i) => i), fixes: fixRows };
let chunks = [all];
if (Buffer.byteLength(build(all, 1, 1)) > PART_MAX) {
  chunks = [{ ents: [], fixes: [] }];
  const fits = (c) => Buffer.byteLength(build(c, chunks.length, 2)) <= PART_MAX;
  for (const i of all.ents) {
    const cur = chunks[chunks.length - 1];
    if (cur.ents.length && !fits({ ents: [...cur.ents, i], fixes: [] })) chunks.push({ ents: [i], fixes: [] });
    else cur.ents.push(i);
  }
  for (const r of fixRows) {
    const cur = chunks[chunks.length - 1];
    if ((cur.ents.length || cur.fixes.length) && !fits({ ents: cur.ents, fixes: [...cur.fixes, r] })) chunks.push({ ents: [], fixes: [r] });
    else cur.fixes.push(r);
  }
}
const outBase = path.resolve(outArg).replace(/\.sql$/, "");
const outFiles = chunks.length === 1 ? [path.resolve(outArg)] : chunks.map((_, i) => `${outBase}-${i + 1}.sql`);
const sqls = chunks.map((c, i) => build(c, i + 1, chunks.length));
for (const sql of sqls) {
  const stray = sql.split("\n").filter((l) => !l.startsWith("--") && /;./.test(l));
  if (stray.length) { console.error(`Semicolon inside a statement:\n${stray[0].slice(0, 120)}`); process.exit(1); }
}
// Remove what an earlier run wrote that this one doesn't (the single file, or extra parts).
for (const f of prevFiles) if (!outFiles.includes(f)) await unlink(f);
for (let i = 0; i < sqls.length; i++) await writeFile(outFiles[i], sqls[i]);
await writeFile(FIXTURE, JSON.stringify(after, null, 1) + "\n");
console.log(`OK: ${after.categories.length} topics, ${after.entries.length} entries (${fresh.length} in this batch${fresh.length ? `: ${counts}` : ""}; ${fixRows.length} corrected fields in ${fixIds.length} entries). Wrote ${outFiles.map((f) => path.relative(process.cwd(), f)).join(", ")} and the test fixture.`);
