// Batch 9: more collection content (src/lib/collections.js).
//   node scripts/content-add.mjs supabase/content/batch-9.mjs supabase/migrations/20261223_more_collections.sql
// New items for each collection are in supabase/content/col9/<id>.mjs (export `items`, same fields
// as supabase/content/col/<id>.mjs), added to the collection's hidden category. Topic phrases
// that also belong to a collection are tagged in col9/tags.mjs.
import { existsSync } from "node:fs";
import { COLLECTIONS } from "../../src/lib/collections.js";
import { tags } from "./col9/tags.mjs";

export const add = {};
for (const c of COLLECTIONS) {
  if (!existsSync(new URL(`./col9/${c.id}.mjs`, import.meta.url))) continue;
  const mod = await import(`./col9/${c.id}.mjs`);
  add[c.id] = mod.items.map(({ g, also = [], ...x }) => ({ ...x, cols: [`${c.id}/${g}`, ...also] }));
}

export const fix = Object.fromEntries(Object.entries(tags).map(([id, cols]) => [id, { cols }]));
