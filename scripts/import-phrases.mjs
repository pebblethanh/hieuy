// Seeds Supabase `categories` + `entries` from data/phrases.json via the PostgREST API directly
// (no npm install needed — just Node's built-in fetch). Safe to re-run: upserts by primary key.
//
// Usage:
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=ey... node scripts/import-phrases.mjs
//
// The service role key is only used here, from your machine. Never put it in assets/supabase-config.js.

import { readFile } from "node:fs/promises";

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars first.");
  process.exit(1);
}

const data = JSON.parse(await readFile(new URL("../data/phrases.json", import.meta.url), "utf8"));

async function upsert(table, rows) {
  const res = await fetch(`${URL_}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      Prefer: "resolution=merge-duplicates,return=minimal"
    },
    body: JSON.stringify(rows)
  });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

const categories = data.categories.map((c, i) => ({ id: c.id, name: c.name, sort: i }));
const entries = data.entries.map((e) => ({
  id: e.id,
  category_id: e.c,
  kind: e.t,
  register: e.r,
  advanced: !!e.adv,
  en: e.en,
  ipa: e.ipa || null,
  vi: e.vi,
  use_note: e.use,
  examples: e.ex,
  similar_phrases: e.sim
}));

await upsert("categories", categories);
console.log(`categories: ${categories.length} upserted`);
await upsert("entries", entries);
console.log(`entries: ${entries.length} upserted`);
