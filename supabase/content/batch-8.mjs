// Batch 8: more examples, so every phrase has four (the examples then fill the page beside the
// side column; see DEVELOPING.md).
//   node scripts/content-add.mjs supabase/content/batch-8.mjs supabase/migrations/20261222_more_examples.sql
// supabase/content/ex/<category>.mjs exports `ex`: { entryId: [[English, Tiếng Việt], ...] }, the
// new examples only. Each entry keeps its own examples and gets as many new ones as it needs to
// reach four. Safe to run again: examples this batch added are recognised and not added twice.
// Set-shaped collection entries (ladders, word families, comparisons) are left out: each of their
// words already has its own example.
import { readFileSync, readdirSync } from "node:fs";

const WANT = 4;
const fx = JSON.parse(readFileSync(new URL("../../tests/fixtures/phrases.json", import.meta.url), "utf8"));
const byId = new Map(fx.entries.map((e) => [e.id, e]));
const dir = new URL("./ex/", import.meta.url);

export const fix = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith(".mjs")).sort()) {
  const { ex } = await import(new URL(f, dir).href);
  for (const [id, mine] of Object.entries(ex)) {
    const e = byId.get(id);
    if (!e) throw new Error(`ex/${f}: no entry ${id}`);
    const own = e.ex.filter((x) => !mine.some((m) => m[0] === x[0]));
    const need = WANT - own.length;
    if (need > 0) fix[id] = { ex: [...own, ...mine.slice(0, need)] };
  }
}
