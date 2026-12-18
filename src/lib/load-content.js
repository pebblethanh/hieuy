/* Reads the dictionary from Supabase (tables `categories` and `entries`) at build time.
   Uses the public publishable key: these tables are readable by anyone, by design.
   Throws if Supabase can't be reached or the data has problems, which fails the build;
   Vercel then keeps serving the last good version of the site. */
import { createClient } from "@supabase/supabase-js";
import { SUPABASE } from "../config.js";
import { validatePhrases } from "./validate.js";

const PAGE = 1000; // Supabase returns at most 1000 rows per request

async function all(sb, table, columns, order) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    let q = sb.from(table).select(columns);
    for (const [col, opts] of order) q = q.order(col, opts);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw new Error(`Supabase ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

export function rowToEntry(r) {
  const e = { id: r.id, slug: r.slug, c: r.category_id, t: r.kind, r: r.register };
  if (r.advanced) e.adv = 1;
  e.en = r.en;
  if (r.ipa) e.ipa = r.ipa;
  e.vi = r.vi;
  if (Array.isArray(r.vi_alts) && r.vi_alts.length) e.alts = r.vi_alts;
  e.use = r.use_note;
  e.ex = r.examples || [];
  e.sim = r.similar_phrases || [];
  if (r.sub) e.s = r.sub;
  if (Array.isArray(r.cols) && r.cols.length) e.cols = r.cols;
  if (Array.isArray(r.items) && r.items.length) e.items = r.items;
  if (Array.isArray(r.mistakes) && r.mistakes.length) e.mistakes = r.mistakes;
  return e;
}

async function entriesWith(sb, cols, extra, order) {
  try {
    return await all(sb, "entries", [cols, ...extra].join(","), order);
  } catch (e) {
    const missing = extra.find((c) => new RegExp(`\\b${c}\\b`).test(e.message));
    if (!missing) throw e;
    return entriesWith(sb, cols, extra.filter((c) => c !== missing), order);
  }
}

/** For working offline: HIEUY_CONTENT_FILE=tests/fixtures/phrases.json npm run dev */
async function fromFile(path) {
  const { readFile } = await import("node:fs/promises");
  return JSON.parse(await readFile(path, "utf8"));
}

export async function loadContent({ url = process.env.SUPABASE_URL || SUPABASE.url, key = process.env.SUPABASE_ANON_KEY || SUPABASE.anonKey } = {}) {
  if (process.env.HIEUY_CONTENT_FILE) {
    const data = await fromFile(process.env.HIEUY_CONTENT_FILE);
    const problems = validatePhrases(data);
    if (problems.length) throw new Error(problems.join("\n"));
    return data;
  }
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const cols = "id,slug,category_id,kind,register,advanced,en,ipa,vi,use_note,examples,similar_phrases,sort";
  const entOrder = [["sort", { ascending: true, nullsFirst: false }], ["id", { ascending: true }]];
  const [cats, ents] = await Promise.all([
    all(sb, "categories", "id,name,sort", [["sort", { ascending: true }], ["id", { ascending: true }]]),
    // vi_alts (other Vietnamese ways to say it), sub (the subtopic) and the collection columns
    // arrived later: build without whichever the database doesn't have yet, until the migration
    // adding it has run.
    entriesWith(sb, cols, ["vi_alts", "sub", "cols", "items", "mistakes"], entOrder),
  ]);
  const order = new Map(cats.map((c, i) => [c.id, i]));
  const data = {
    categories: cats.map((c) => ({ id: c.id, name: c.name })),
    // grouped by topic (topic order), then each entry's own order
    entries: ents.map(rowToEntry).sort((a, b) => (order.get(a.c) ?? 1e9) - (order.get(b.c) ?? 1e9)),
  };
  const problems = validatePhrases(data);
  if (!data.entries.length) problems.unshift("Supabase returned no entries (is the `entries` table empty, or not readable by the public key?).");
  if (problems.length) {
    throw new Error(`The dictionary in Supabase has ${problems.length} problem(s); the site was not rebuilt:\n  ` + problems.join("\n  "));
  }
  return data;
}
