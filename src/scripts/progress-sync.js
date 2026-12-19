/* Keeps Ôn tập progress (src/lib/progress.js) in the account when signed in: reads the
   account's row in learning_stats, merges it with this device's, writes both back when they
   differ. Until the table exists (supabase/migrations/20261224_learning_stats.sql) it does
   nothing and progress stays on the device. */
import { supabase, currentUser } from "./core.js";
import { load, save, merge, clean, sameStats } from "../lib/progress.js";

const MISSING_TABLE = new Set(["PGRST205", "42P01"]);
let missing = false;
let running = null;

/** Sync now. Resolves to the merged progress, or null when not signed in or nothing to do. */
export function syncProgress() {
  if (running) return running.then(() => syncProgress());
  running = run().catch(() => null).finally(() => { running = null; });
  return running;
}
async function run() {
  const u = currentUser();
  if (!u || missing) return null;
  const sb = await supabase();
  if (!sb) return null;
  const res = await sb.from("learning_stats").select("days,goal,best,sound,set_at").eq("user_id", u.id).maybeSingle();
  if (res.error) { if (MISSING_TABLE.has(res.error.code)) missing = true; return null; }
  const remote = res.data ? clean({ ...res.data, setAt: Number(res.data.set_at) || 0 }) : null;
  const local = load(u.id);
  const merged = merge(local, remote);
  if (currentUser()?.id !== u.id) return null; // signed out meanwhile: keep nothing
  if (!sameStats(merged, local)) save({ ...load(u.id), ...pick(merged) }, u.id);
  if (!sameStats(merged, remote)) {
    const up = await sb.from("learning_stats").upsert({
      user_id: u.id, days: merged.days, goal: merged.goal, best: merged.best, sound: merged.sound,
      set_at: merged.setAt, updated_at: new Date().toISOString(),
    });
    if (up.error && MISSING_TABLE.has(up.error.code)) missing = true;
  }
  return currentUser() && currentUser().id === u.id ? load(u.id) : null;
}
// only what the account holds; `speak` stays as this device has it
const pick = ({ days, goal, best, sound, setAt }) => ({ days, goal, best, sound, setAt });
