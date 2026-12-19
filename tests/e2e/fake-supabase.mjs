/* A stand-in for Supabase in the browser tests: a signed-in session saved where supabase-js looks
   for it, and an in-memory database answering the REST calls the site makes (src/lib/remote.js,
   src/scripts/progress-sync.js). Nothing in the site knows it is being tested.
   Usage: const sb = await fakeSupabase(context); await sb.signIn(page, user); sb.db.favorites … */
import { SUPABASE } from "../../src/config.js";

const ref = new URL(SUPABASE.url).hostname.split(".")[0];
export const SESSION_KEY = `sb-${ref}-auth-token`;
// primary keys, for upserts
const KEYS = {
  favorites: ["user_id", "entry_id"], lists: ["id"], list_items: ["list_id", "entry_id"],
  my_phrases: ["id"], review_progress: ["user_id", "entry_id"], learning_stats: ["user_id"],
};

export async function fakeSupabase(context) {
  const db = Object.fromEntries(Object.keys(KEYS).map((t) => [t, []]));
  const users = new Map();
  const filters = (url) => [...url.searchParams].filter(([k, v]) => k !== "select" && k !== "order" && /^eq\./.test(v)).map(([k, v]) => [k, v.slice(3)]);
  const match = (row, fs) => fs.every(([k, v]) => String(row[k]) === v);
  const json = (route, status, body) => route.fulfill({ status, contentType: "application/json", body: body === undefined ? "" : JSON.stringify(body) });

  await context.route(`${SUPABASE.url}/**`, async (route) => {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const path = url.pathname;
    if (path.startsWith("/auth/v1/")) {
      const token = (req.headers().authorization || "").replace(/^Bearer /, "");
      if (path.endsWith("/user")) return users.has(token) ? json(route, 200, users.get(token)) : json(route, 401, { message: "no session" });
      if (path.endsWith("/logout")) return json(route, 204);
      return json(route, 400, { message: "not in the fake" });
    }
    const table = path.replace("/rest/v1/", "");
    if (!KEYS[table]) return json(route, 404, { code: "PGRST205", message: "no table" });
    const rows = db[table], fs = filters(url);
    if (method === "GET") {
      let out = rows.filter((r) => match(r, fs));
      if (table === "lists") out = out.map((l) => ({ ...l, list_items: db.list_items.filter((i) => i.list_id === l.id).map((i) => ({ entry_id: i.entry_id })) }));
      return json(route, 200, out);
    }
    if (method === "POST") {
      const body = [].concat(JSON.parse(req.postData() || "[]"));
      const ignore = /ignore-duplicates/.test(req.headers().prefer || "");
      for (const r of body) {
        const i = rows.findIndex((x) => KEYS[table].every((k) => x[k] === r[k]));
        if (i < 0) rows.push({ created_at: new Date().toISOString(), ...r });
        else if (!ignore) rows[i] = { ...rows[i], ...r };
      }
      return json(route, 201);
    }
    if (method === "DELETE") {
      db[table] = rows.filter((r) => !match(r, fs));
      if (table === "lists") db.list_items = db.list_items.filter((i) => db.lists.some((l) => l.id === i.list_id));
      return json(route, 204);
    }
    return json(route, 405, { message: method });
  });

  return {
    db,
    /** Sign `page`'s browser in as `user` ({ id, name }), as if back from Google. Reload after. */
    async signIn(page, { id, name = "Lan Test" }) {
      const token = "fake-" + id;
      const user = { id, aud: "authenticated", role: "authenticated", email: `${id}@example.test`, user_metadata: { full_name: name }, app_metadata: { provider: "google" } };
      users.set(token, user);
      const session = { access_token: token, refresh_token: "r-" + id, token_type: "bearer", expires_in: 3600 * 24 * 365, expires_at: Math.floor(Date.now() / 1000) + 3600 * 24 * 365, user };
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [SESSION_KEY, JSON.stringify(session)]);
    },
  };
}
