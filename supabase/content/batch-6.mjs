// Batch 6: more everyday phrases, ten new subtopics (weather, group chat, parties, cooking,
// groceries, neighbours, banking, exercise, learning English, work email) and more phrasal verbs.
//   node scripts/content-add.mjs supabase/content/batch-6.mjs supabase/migrations/20261220_more_everyday.sql
import * as A from "./batch-6a.mjs";
import * as B from "./batch-6b.mjs";
import * as C from "./batch-6c.mjs";
import * as D from "./batch-6d.mjs";
import * as E from "./batch-6e.mjs";

export const topics = [];

const merged = {};
for (const part of [A, B, C, D]) for (const [cat, list] of Object.entries(part)) (merged[cat] ||= []).push(...list);
// Phrasal verbs (category dongtu) are grouped by verb in their files; they have no subtopic.
merged.dongtu = Object.values(E).flat();
export const add = merged;
