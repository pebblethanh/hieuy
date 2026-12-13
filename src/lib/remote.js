/* Supabase side of the store: read the notebook, send one operation. Every write is an upsert
   or a delete by key, so retries are harmless. Errors are classified for the outbox:
   `permanent` means retrying cannot help (bad data, permission, deleted entry) and the
   operation is dropped; anything else (offline, timeout, server busy, expired token) is retried. */

const MISSING_TABLE = new Set(["PGRST205", "42P01"]);

export class RemoteError extends Error {
  constructor(error, status) {
    super((error && error.message) || "request failed");
    this.code = (error && error.code) || "";
    this.status = status || 0;
    const transient = this.status === 0 || this.status === 401 || this.status === 408 || this.status === 429 || this.status >= 500;
    this.permanent = !transient || MISSING_TABLE.has(this.code);
  }
}

function check(res) {
  if (res && res.error) throw new RemoteError(res.error, res.status);
  return res;
}

export function createRemote(sb) {
  return {
    async pull(uid) {
      const [fav, lists, mine, rev] = await Promise.all([
        sb.from("favorites").select("entry_id,created_at").eq("user_id", uid).order("created_at"),
        sb.from("lists").select("id,name,created_at,list_items(entry_id)").eq("user_id", uid).order("created_at"),
        sb.from("my_phrases").select("id,vi,en,note,link,created_at").eq("user_id", uid).order("created_at", { ascending: false }),
        sb.from("review_progress").select("entry_id,box,due").eq("user_id", uid),
      ]);
      check(fav); check(lists); check(mine);
      // review_progress arrives with a later migration; work without it until then
      if (rev.error && !MISSING_TABLE.has(rev.error.code)) check(rev);
      const review = {};
      (rev.data || []).forEach((r) => { review[r.entry_id] = { b: r.box, d: r.due }; });
      return {
        fav: (fav.data || []).map((r) => r.entry_id),
        lists: (lists.data || []).map((l) => ({ id: l.id, name: l.name, items: (l.list_items || []).map((i) => i.entry_id) })),
        mine: (mine.data || []).map((m) => ({
          id: m.id, vi: m.vi, en: m.en || "", note: m.note || "", link: m.link || "", at: Date.parse(m.created_at) || 0,
        })),
        review,
      };
    },

    async send(uid, op) {
      switch (op.t) {
        case "fav+":
          return check(await sb.from("favorites").upsert({ user_id: uid, entry_id: op.e }, { onConflict: "user_id,entry_id", ignoreDuplicates: true }));
        case "fav-":
          return check(await sb.from("favorites").delete().eq("user_id", uid).eq("entry_id", op.e));
        case "list+":
          return check(await sb.from("lists").upsert({ id: op.id, user_id: uid, name: op.name }, { onConflict: "id" }));
        case "list-":
          return check(await sb.from("lists").delete().eq("user_id", uid).eq("id", op.id));
        case "item+":
          return check(await sb.from("list_items").upsert({ list_id: op.l, entry_id: op.e }, { onConflict: "list_id,entry_id", ignoreDuplicates: true }));
        case "item-":
          return check(await sb.from("list_items").delete().eq("list_id", op.l).eq("entry_id", op.e));
        case "mine+": {
          const m = op.m;
          return check(await sb.from("my_phrases").upsert(
            { id: m.id, user_id: uid, vi: m.vi, en: m.en || null, note: m.note || null, link: m.link || null }, { onConflict: "id" }));
        }
        case "mine-":
          return check(await sb.from("my_phrases").delete().eq("user_id", uid).eq("id", op.id));
        case "rev":
          return check(await sb.from("review_progress").upsert(
            { user_id: uid, entry_id: op.e, box: op.b, due: op.d, updated_at: new Date().toISOString() }, { onConflict: "user_id,entry_id" }));
        default: {
          const err = new Error("unknown operation " + op.t);
          err.permanent = true;
          throw err;
        }
      }
    },
  };
}
