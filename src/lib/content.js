/* Build-time access to the dictionary. Supabase is the source: edit categories and entries in
   the Supabase Table Editor and the site is rebuilt from them (see DEVELOPING.md). */
import { loadContent } from "./load-content.js";

const raw = await loadContent();

export const CATS = raw.categories;
export const PH = raw.entries;
export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];

export const catOf = (id) => CATS.find((c) => c.id === id);
export const byCat = (id) => PH.filter((p) => p.c === id);
export const entryUrl = (p) => `/e/${p.slug}`;
export const catUrl = (c) => `/chu-de/${c.id}`;
