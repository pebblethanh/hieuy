/* Integration test: the real Supabase client + src/lib/remote.js + the store, against a real
   PostgREST (Supabase's REST server) on Postgres with supabase/schema.sql and the migrations.
   Skipped unless SUPABASE_TEST_URL points at such a server; see DEVELOPING.md. */
import { describe, it, expect, beforeAll } from "vitest";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createRemote } from "../src/lib/remote.js";
import { createStore } from "../src/lib/store.js";

const URL_ = process.env.SUPABASE_TEST_URL;
const SECRET = process.env.SUPABASE_TEST_JWT_SECRET || "test-secret-test-secret-test-secret-0123";
const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002";

function jwt(claims) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, ...claims })}`;
  return `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`;
}
const anonKey = () => jwt({ role: "anon" });
const clientFor = (uid, url = URL_) => createClient(url, anonKey(), { accessToken: async () => jwt({ role: "authenticated", sub: uid }) });
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const noTimers = { setTimeout: () => 1, clearTimeout: () => {} };

describe.skipIf(!URL_)("remote.js against PostgREST", () => {
  let ra, rb;
  beforeAll(async () => {
    ra = createRemote(clientFor(A));
    rb = createRemote(clientFor(B));
    // start clean, so the test can be re-run against the same database
    for (const [r, uid] of [[ra, A], [rb, B]]) {
      const s = await r.pull(uid);
      for (const e of s.fav) await r.send(uid, { t: "fav-", e });
      for (const l of s.lists) await r.send(uid, { t: "list-", id: l.id });
      for (const m of s.mine) await r.send(uid, { t: "mine-", id: m.id });
    }
  });

  it("every write is idempotent and pull reads it back", async () => {
    const L = "c0ffee00-0000-4000-8000-000000000001", M = "c0ffee00-0000-4000-8000-0000000000aa";
    const ops = [
      { t: "fav+", e: "chao-01" }, { t: "fav+", e: "chao-01" },
      { t: "list+", id: L, name: "Đi làm" }, { t: "list+", id: L, name: "Đi làm" },
      { t: "item+", l: L, e: "congso-01" }, { t: "item+", l: L, e: "congso-01" },
      { t: "mine+", m: { id: M, vi: "không gấp", en: "", note: "", link: "" } },
      { t: "mine+", m: { id: M, vi: "không gấp", en: "No rush", note: "", link: "" } },
      { t: "rev", e: "chao-02", b: 1, d: "2026-12-14" }, { t: "rev", e: "chao-02", b: 2, d: "2026-12-16" },
      { t: "list+", id: L, name: "Công việc" },
    ];
    for (const op of ops) await ra.send(A, op);
    const s = await ra.pull(A);
    expect(s.fav).toEqual(["chao-01"]);
    expect(s.lists).toEqual([{ id: L, name: "Công việc", items: ["congso-01"] }]);
    expect(s.mine).toHaveLength(1);
    expect(s.mine[0]).toMatchObject({ id: M, vi: "không gấp", en: "No rush" });
    expect(s.review["chao-02"]).toEqual({ b: 2, d: "2026-12-16" });
  });

  it("deletes work, and deleting twice is fine", async () => {
    const L = "c0ffee00-0000-4000-8000-000000000001";
    for (const op of [{ t: "item-", l: L, e: "congso-01" }, { t: "item-", l: L, e: "congso-01" }, { t: "fav-", e: "chao-01" }, { t: "list-", id: L }, { t: "list-", id: L }])
      await ra.send(A, op);
    const s = await ra.pull(A);
    expect(s.fav).toEqual([]);
    expect(s.lists).toEqual([]);
  });

  it("people cannot see or touch each other's notebooks", async () => {
    const L = "c0ffee00-0000-4000-8000-0000000000b1";
    await ra.send(A, { t: "list+", id: L, name: "Của A" });
    expect((await rb.pull(B)).lists).toEqual([]);
    const err = await rb.send(B, { t: "item+", l: L, e: "chao-01" }).catch((e) => e);
    expect(err.permanent).toBe(true); // RLS refusal: retrying will never help
    const steal = await rb.send(B, { t: "list+", id: L, name: "hijack" }).catch((e) => e);
    expect(steal && steal.permanent).toBe(true);
    expect((await ra.pull(A)).lists.find((l) => l.id === L).name).toBe("Của A");
  });

  it("an entry the database doesn't know is a permanent error", async () => {
    const err = await ra.send(A, { t: "fav+", e: "no-such-entry" }).catch((e) => e);
    expect(err.permanent).toBe(true);
  });

  it("a server that can't be reached is a temporary error", async () => {
    const dead = createRemote(clientFor(A, "http://127.0.0.1:9"));
    const err = await dead.send(A, { t: "fav+", e: "chao-01" }).catch((e) => e);
    expect(err.permanent).toBe(false);
  });

  it("the whole store: guest notebook merges in once, even with sign-in reported twice", async () => {
    const st = createStore({ storage: mem(), remote: ra, timers: noTimers });
    st.apply({ t: "fav+", e: "khen-01" });
    st.apply({ t: "list+", id: "c0ffee00-0000-4000-8000-0000000000c1", name: "của a" }); // same name as A's "Của A"
    st.apply({ t: "item+", l: "c0ffee00-0000-4000-8000-0000000000c1", e: "khen-02" });
    st.apply({ t: "mine+", m: { id: "c0ffee00-0000-4000-8000-0000000000c2", vi: "tuyệt vời", en: "", note: "", link: "", at: 1 } });
    await Promise.all([st.setUser({ id: A }), st.setUser({ id: A })]);
    const s = await ra.pull(A);
    expect(s.fav).toContain("khen-01");
    expect(s.lists.filter((l) => l.name.toLowerCase() === "của a")).toHaveLength(1);
    expect(s.lists.find((l) => l.name === "Của A").items).toContain("khen-02");
    expect(s.mine.filter((m) => m.vi === "tuyệt vời")).toHaveLength(1);
    expect(st.pending).toBe(0);
  });

  it("delete_my_account removes only the caller", async () => {
    await rb.send(B, { t: "fav+", e: "chao-03" });
    const sbB = clientFor(B);
    const { error } = await sbB.rpc("delete_my_account");
    expect(error).toBe(null);
    expect((await rb.pull(B)).fav).toEqual([]);
    expect((await ra.pull(A)).fav.length).toBeGreaterThan(0);
    const anon = createClient(URL_, anonKey());
    const res = await anon.rpc("delete_my_account");
    expect(res.error).not.toBe(null);
  });
});
