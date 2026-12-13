// Batch 3: the phrasal verbs section ("Cụm động từ"), one topic the site shows grouped by verb.
//   node scripts/content-add.mjs supabase/content/batch-3.mjs supabase/migrations/20261217_phrasal_verbs.sql
// Each entry's English is the bare phrasal verb. Write "someone"/"something" where the object goes:
// between verb and particle when it can split (pick someone up), after the particle when it can't
// (look after someone). The site groups entries by their first word.
import * as A from "./batch-3a.mjs";
import * as B from "./batch-3b.mjs";
import * as C from "./batch-3c.mjs";
import * as D from "./batch-3d.mjs";

export const topics = [["dongtu", "Cụm động từ", "phongvan"]];

export const add = { dongtu: [A, B, C, D].flatMap((m) => Object.values(m).flat()) };
