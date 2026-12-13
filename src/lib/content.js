/* Build-time access to the dictionary. data/phrases.json is the single source of truth:
   pages are generated from it, and scripts/import-phrases.mjs copies it into Supabase. */
import raw from "../../data/phrases.json";
import { validatePhrases } from "./validate.js";

const problems = validatePhrases(raw);
if (problems.length) throw new Error("data/phrases.json has problems:\n  " + problems.join("\n  "));

export const CATS = raw.categories;
export const PH = raw.entries;
export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];

export const catOf = (id) => CATS.find((c) => c.id === id);
export const byCat = (id) => PH.filter((p) => p.c === id);
export const entryUrl = (p) => `/e/${p.slug}`;
export const catUrl = (c) => `/chu-de/${c.id}`;
