// Batch 7: collections (src/lib/collections.js, docs/collections-plan.md).
//   node scripts/content-add.mjs supabase/content/batch-7.mjs supabase/migrations/20261221_collections.sql
// Each collection's own items are in supabase/content/col/<id>.mjs (export `items`), stored in a
// hidden category with the collection's id; topic phrases that also belong to a collection are
// tagged in supabase/content/col/tags.mjs (a `fix` setting their cols).
import { COLLECTIONS } from "../../src/lib/collections.js";
import { tags } from "./col/tags.mjs";

// The hidden home categories go after the phrasal verbs, in collection order.
export const topics = COLLECTIONS.map((c, i, a) => [c.id, c.name, i ? a[i - 1].id : "dongtu"]);

export const add = {};
for (const c of COLLECTIONS) {
  const mod = await import(`./col/${c.id}.mjs`);
  // Every item is in its own collection; the group is given as g.
  add[c.id] = mod.items.map(({ g, also = [], ...x }) => ({ ...x, cols: [`${c.id}/${g}`, ...also] }));
}

export const fix = Object.fromEntries(Object.entries(tags).map(([id, cols]) => [id, { cols }]));
