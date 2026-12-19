/* Recent searches, kept on this device only (localStorage), newest first. A search is kept when
   it is submitted or one of its results is opened, not on every keystroke. */
import { norm } from "./text.js";

const KEY = "hieuy-recent", MAX = 8;

export function getRecent() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch { return []; }
}
function save(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch { /* private mode: nothing kept */ }
}
/** Keep a search; the same words typed with or without accents count as one, latest spelling wins. */
export function addRecent(q) {
  const t = String(q || "").trim().slice(0, 80);
  if (!t || !norm(t)) return;
  save([t, ...getRecent().filter((x) => norm(x) !== norm(t))]);
}
export function removeRecent(q) { save(getRecent().filter((x) => norm(x) !== norm(q))); }
export function clearRecent() { save([]); }
