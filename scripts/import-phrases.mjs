// Copies data/phrases.json into Supabase `categories` + `entries` (upsert by id; safe to re-run).
// Saved favourites and lists point at these rows, so new entries must reach Supabase before
// anyone can save them.
//
// By hand:  SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run push-content
// On Vercel: add SUPABASE_SERVICE_ROLE_KEY (and SUPABASE_URL) as environment variables for
//            Production only; every production deploy then runs this automatically.
//
// The service-role key bypasses all security rules. Keep it in Vercel's environment settings
// or your shell, never in the code or in src/config.js.
import { readFile } from "node:fs/promises";

const onlyIfConfigured = process.argv.includes("--if-configured");
const URL_ = process.env.SUPABASE_URL || "https://uknyjzkintfmsbncbbga.supabase.co";
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (onlyIfConfigured) {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    console.log("push-content: preview deploy, not touching Supabase.");
    process.exit(0);
  }
  if (!KEY) {
    console.log("push-content: SUPABASE_SERVICE_ROLE_KEY not set, skipping (run `npm run push-content` by hand after adding entries).");
    process.exit(0);
  }
}
if (!KEY) {
  console.error("Set SUPABASE_SERVICE_ROLE_KEY (and SUPABASE_URL if not the default) first.");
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
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
}

const categories = data.categories.map((c, i) => ({ id: c.id, name: c.name, sort: i }));
const entries = data.entries.map((e) => ({
  id: e.id, category_id: e.c, kind: e.t, register: e.r, advanced: !!e.adv,
  en: e.en, ipa: e.ipa || null, vi: e.vi, use_note: e.use, examples: e.ex, similar_phrases: e.sim,
  updated_at: new Date().toISOString(),
}));

try {
  await upsert("categories", categories);
  await upsert("entries", entries);
  console.log(`push-content: ${categories.length} categories, ${entries.length} entries upserted to Supabase.`);
} catch (err) {
  // Fail the deploy: shipping entries the database doesn't know would make saving them fail.
  console.error("push-content failed: " + err.message);
  process.exit(1);
}
