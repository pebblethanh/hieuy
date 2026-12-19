// Batch 10 (December 2026): everyday expressions and current slang people looked for and didn't
// find, like "make the most of it" and "locked in". Topic phrases are in batch-10a.mjs; the
// collections' own items (idioms, slang, conversation words, expressions) in batch-10b.mjs, each
// with its group as g.
//   node scripts/content-add.mjs supabase/content/batch-10.mjs supabase/migrations/20261225_batch10_expressions.sql
import * as A from "./batch-10a.mjs";
import * as B from "./batch-10b.mjs";

export const topics = [];

const add = { ...A };
for (const [col, list] of Object.entries(B)) {
  add[col] = col === "dongtu" ? list : list.map(({ g, ...x }) => ({ ...x, cols: [`${col}/${g}`] }));
}
export { add };
