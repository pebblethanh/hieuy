/* Build-time access to the dictionary. Supabase is the source: edit categories and entries in
   the Supabase Table Editor and the site is rebuilt from them (see DEVELOPING.md). */
import { loadContent } from "./load-content.js";
import { PV_CAT, pvGroups } from "./phrasal.js";
import { COLLECTIONS, isColHome, inCol } from "./collections.js";

const raw = await loadContent();

/** Every category, the phrasal verbs one included. */
export const ALL_CATS = raw.categories;
/** Topics (Chủ đề). Phrasal verbs and each collection's own items are categories in the data,
    but their own sections on the site. */
export const CATS = ALL_CATS.filter((c) => c.id !== PV_CAT && !isColHome(c.id));
const TOPIC_IDS = new Set(CATS.map((c) => c.id));
export const PH = raw.entries;
export const REGN = ["", "Thân mật", "Trung tính", "Trang trọng"];

export const catOf = (id) => ALL_CATS.find((c) => c.id === id);
export const byCat = (id) => PH.filter((p) => p.c === id);
export const entryUrl = (p) => `/e/${p.slug}`;
export const catUrl = (c) => `/chu-de/${c.id}`;

/* ---------- phrasal verbs ---------- */
export const PV = byCat(PV_CAT);
/** Topic phrases (not phrasal verbs, not a collection's own items), for counts like "359 câu". */
export const PHRASES = PH.filter((p) => TOPIC_IDS.has(p.c));
/** Verb groups A–Z. A verb with this many phrasal verbs or more gets its own page. */
export const PV_PAGE_MIN = 3;
export const PV_GROUPS = pvGroups(PV);
export const PV_URL = "/cum-dong-tu";
export const verbUrl = (g) => (g.items.length >= PV_PAGE_MIN ? `${PV_URL}/${g.verb}` : `${PV_URL}#${g.verb}`);
export const groupOf = (p) => PV_GROUPS.find((g) => g.items.includes(p));

/* ---------- collections (src/lib/collections.js) ---------- */
/** Each collection with its entries, empty ones left out: its own items first (in the order they
    were written), then the topic phrases tagged into it. */
export const COLS = COLLECTIONS.map((c) => {
  const all = inCol(c.id, PH);
  return { ...c, items: [...all.filter((p) => p.c === c.id), ...all.filter((p) => p.c !== c.id)] };
}).filter((c) => c.items.length);
/** Every entry that is in at least one collection. */
export const COL_ENTRIES = PH.filter((p) => COLS.some((c) => c.items.includes(p)));
export const colWith = (id) => COLS.find((c) => c.id === id);
