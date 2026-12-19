import { describe, it, expect, beforeEach } from "vitest";
import { createStore, applyAll, mergeOps, fromV1, emptyState, V1_KEY } from "../src/lib/store.js";

/* An in-memory "server" with the same keys and idempotency as the Supabase tables. */
function fakeServer() {
  const db = { favorites: new Set(), lists: new Map(), items: new Set(), mine: new Map(), review: new Map() };
  let offline = false, failNext = null, sends = 0;
  const own = (uid) => [...db.lists.values()].filter((l) => l.user === uid);
  const remote = {
    async pull(uid) {
      if (offline) throw Object.assign(new Error("offline"), { permanent: false });
      return {
        fav: [...db.favorites].filter((k) => k.startsWith(uid + "|")).map((k) => k.split("|")[1]),
        lists: own(uid).map((l) => ({ id: l.id, name: l.name, items: [...db.items].filter((k) => k.startsWith(l.id + "|")).map((k) => k.split("|")[1]) })),
        mine: [...db.mine.values()].filter((m) => m.user === uid).map(({ user, ...m }) => m),
        review: Object.fromEntries([...db.review].filter(([k]) => k.startsWith(uid + "|")).map(([k, v]) => [k.split("|")[1], v])),
      };
    },
    async send(uid, op) {
      sends++;
      if (offline) throw Object.assign(new Error("offline"), { permanent: false });
      if (failNext) { const f = failNext; failNext = null; throw f; }
      switch (op.t) {
        case "fav+": db.favorites.add(uid + "|" + op.e); break;
        case "fav-": db.favorites.delete(uid + "|" + op.e); break;
        case "list+": db.lists.set(op.id, { id: op.id, name: op.name, user: uid }); break;
        case "list-": db.lists.delete(op.id); [...db.items].forEach((k) => k.startsWith(op.id + "|") && db.items.delete(k)); break;
        case "item+":
          if (!db.lists.has(op.l)) throw Object.assign(new Error("fk"), { permanent: true });
          db.items.add(op.l + "|" + op.e); break;
        case "item-": db.items.delete(op.l + "|" + op.e); break;
        case "mine+": db.mine.set(op.m.id, { ...(db.mine.get(op.m.id) || {}), ...op.m, user: uid }); break;
        case "mine-": db.mine.delete(op.id); break;
        case "rev": db.review.set(uid + "|" + op.e, { b: op.b, d: op.d }); break;
      }
    },
  };
  return {
    db, remote,
    set offline(v) { offline = v; },
    failOnce(err) { failNext = err; },
    get sends() { return sends; },
  };
}

function memStorage(shared) {
  const m = shared || new Map();
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
const noTimers = { setTimeout: () => 1, clearTimeout: () => {} };
const A = { id: "user-a" }, B = { id: "user-b" };

let server, storage, notices, store;
function make(opts = {}) {
  return createStore({ storage, remote: server.remote, timers: noTimers, onNotice: (k, v) => notices.push([k, v]), ...opts });
}
beforeEach(() => {
  server = fakeServer();
  storage = memStorage();
  notices = [];
  store = make();
});

describe("guest", () => {
  it("keeps changes on the device without touching the server", () => {
    store.apply({ t: "fav+", e: "chao-01" });
    store.apply({ t: "list+", id: "L1", name: "Đi làm" });
    store.apply({ t: "item+", l: "L1", e: "congso-01" });
    expect(store.state.fav).toEqual(["chao-01"]);
    expect(store.state.lists[0].items).toEqual(["congso-01"]);
    expect(server.sends).toBe(0);
    expect(make().state.fav).toEqual(["chao-01"]); // survives reload
  });
});

describe("sign-in", () => {
  it("merges guest data into an account that already has data, instead of overwriting either side", async () => {
    server.db.favorites.add("user-a|camon-01");
    server.db.lists.set("R1", { id: "R1", name: "Đi làm", user: "user-a" });
    server.db.items.add("R1|congso-02");
    store.apply({ t: "fav+", e: "chao-01" });
    store.apply({ t: "list+", id: "L1", name: "đi làm " }); // same list, different case/spacing
    store.apply({ t: "item+", l: "L1", e: "congso-01" });
    store.apply({ t: "list+", id: "L2", name: "Quán" });
    store.apply({ t: "item+", l: "L2", e: "cafe-01" });
    await store.setUser(A);
    expect(store.state.fav.sort()).toEqual(["camon-01", "chao-01"]);
    expect(store.state.lists.map((l) => l.name).sort()).toEqual(["Quán", "Đi làm"]);
    expect(store.state.lists.find((l) => l.id === "R1").items.sort()).toEqual(["congso-01", "congso-02"]);
    expect(store.pending).toBe(0);
    expect(server.db.lists.size).toBe(2);
    expect([...server.db.items].sort()).toEqual(["L2|cafe-01", "R1|congso-01", "R1|congso-02"]);
  });

  it("does not duplicate anything when sign-in is reported twice at once (init + auth event)", async () => {
    store.apply({ t: "list+", id: "L1", name: "Đi làm" });
    store.apply({ t: "mine+", m: { id: "M1", vi: "không gấp đâu", en: "", note: "", link: "", at: 1 } });
    await Promise.all([store.setUser(A), store.setUser(A), store.setUser({ ...A })]);
    expect(server.db.lists.size).toBe(1);
    expect(server.db.mine.size).toBe(1);
    expect(store.state.lists).toHaveLength(1);
    expect(store.state.mine).toHaveLength(1);
  });

  it("can add items to a list immediately after creating it, before the server has answered", async () => {
    await store.setUser(A);
    server.offline = true;
    store.apply({ t: "list+", id: "L9", name: "Mới" });
    store.apply({ t: "item+", l: "L9", e: "chao-03" });
    expect(store.state.lists[0].items).toEqual(["chao-03"]);
    server.offline = false;
    await store.flush();
    expect([...server.db.items]).toEqual(["L9|chao-03"]);
  });

  it("clears the guest record, so signing out does not bring it back", async () => {
    store.apply({ t: "fav+", e: "chao-01" });
    await store.setUser(A);
    store.forget("user-a");
    expect(store.state.fav).toEqual([]);
  });
});

describe("sign-in on a shared device", () => {
  it("keeps the guest record apart when the person says it is not theirs", async () => {
    store.apply({ t: "fav+", e: "chao-01" });
    store.apply({ t: "rev", e: "chao-01", b: 2, d: "2026-12-20" });
    await store.setUser(A, { merge: false });
    expect(store.state.fav).toEqual([]);
    expect(store.state.review).toEqual({});
    expect(server.db.favorites.size).toBe(0);
    expect(store.guestData().fav).toEqual(["chao-01"]); // still on the device
    store.forget("user-a");
    expect(store.state.fav).toEqual(["chao-01"]); // signed out: the guest notebook again
  });
  it("adds the guest record later when asked, once", async () => {
    store.apply({ t: "fav+", e: "chao-01" });
    store.apply({ t: "list+", id: "L1", name: "Đi làm" });
    await store.setUser(A, { merge: false });
    store.adopt();
    store.adopt();
    await store.flush();
    expect([...server.db.favorites]).toEqual(["user-a|chao-01"]);
    expect(server.db.lists.size).toBe(1);
    expect(store.guestData().fav).toEqual([]);
  });
  it("never puts one account's data into another's", async () => {
    await store.setUser(A);
    store.apply({ t: "fav+", e: "chao-01" });
    await store.flush();
    store.forget("user-a");
    await store.setUser(B);
    expect(store.state.fav).toEqual([]);
    expect(server.db.favorites.has("user-b|chao-01")).toBe(false);
  });
});

describe("offline and failures", () => {
  it("keeps failed changes and sends them when the connection returns", async () => {
    await store.setUser(A);
    server.offline = true;
    store.apply({ t: "fav+", e: "chao-01" });
    store.apply({ t: "mine+", m: { id: "M1", vi: "xin chào", en: "", note: "", link: "", at: 1 } });
    await store.flush();
    expect(store.pending).toBe(2);
    expect(store.state.fav).toEqual(["chao-01"]);
    // a reload while offline still shows the change
    const again = make();
    await again.setUser(A);
    expect(again.state.fav).toEqual(["chao-01"]);
    server.offline = false;
    await again.flush();
    expect(again.pending).toBe(0);
    expect(server.db.favorites.has("user-a|chao-01")).toBe(true);
  });

  it("a refresh from the server never hides changes that are still unsent", async () => {
    await store.setUser(A);
    server.failOnce(Object.assign(new Error("busy"), { permanent: false }));
    store.apply({ t: "fav+", e: "chao-02" });
    await store.flush();
    await store.pull();
    expect(store.state.fav).toEqual(["chao-02"]);
  });

  it("drops an operation the server will never accept and tells the app", async () => {
    await store.setUser(A);
    store.apply({ t: "item+", l: "no-such-list", e: "chao-01" });
    store.apply({ t: "fav+", e: "chao-01" });
    await store.flush();
    expect(store.pending).toBe(0);
    expect(notices.some(([k]) => k === "drop")).toBe(true);
    expect(server.db.favorites.has("user-a|chao-01")).toBe(true); // the queue kept going
  });

  it("sending the same operation twice (two tabs) is harmless", async () => {
    await store.setUser(A);
    const op = { t: "mine+", m: { id: "M1", vi: "a", en: "", note: "", link: "", at: 1 } };
    await server.remote.send("user-a", op);
    store.apply(op);
    await store.flush();
    expect(server.db.mine.size).toBe(1);
  });
});

describe("sign-out and shared computers", () => {
  it("forget() removes the account's copy from the device", async () => {
    await store.setUser(A);
    store.apply({ t: "fav+", e: "chao-01" });
    await store.flush();
    store.forget("user-a");
    expect([...storage.map.keys()].filter((k) => k.includes("user-a"))).toEqual([]);
    expect(store.state.fav).toEqual([]);
  });

  it("the next person to sign in does not receive the previous person's notebook", async () => {
    await store.setUser(A);
    store.apply({ t: "fav+", e: "chao-01" });
    await store.flush();
    store.forget("user-a");
    await store.setUser(B);
    expect(store.state.fav).toEqual([]);
    expect(server.db.favorites.has("user-b|chao-01")).toBe(false);
  });

  it("an expired session keeps unsent changes for when the same person signs back in", async () => {
    await store.setUser(A);
    server.offline = true;
    store.apply({ t: "fav+", e: "chao-07" });
    await store.flush();
    await store.setUser(null);
    expect(store.state.fav).toEqual([]);
    server.offline = false;
    await store.setUser(A);
    expect(server.db.favorites.has("user-a|chao-07")).toBe(true);
  });

  it("settle() reports changes that could not be sent", async () => {
    await store.setUser(A);
    server.offline = true;
    store.apply({ t: "fav+", e: "chao-01" });
    expect(await store.settle()).toBe(1);
  });
});

describe("upgrade from the old format", () => {
  const v1 = {
    fav: ["chao-01"],
    lists: [{ id: "l1", remoteId: "6f1c2c43-6b5e-4b8b-9d55-0d3c0d8f0a11", name: "Đi làm", items: ["congso-01"] }],
    mine: [{ id: "u1", remoteId: "0b2a3c4d-1111-4222-8333-944455566677", vi: "không gấp", en: "No rush", note: "", link: "" }],
  };

  it("a signed-in user's old data merges without duplicates (ids reuse the server's)", async () => {
    server.db.lists.set(v1.lists[0].remoteId, { id: v1.lists[0].remoteId, name: "Đi làm", user: "user-a" });
    server.db.items.add(v1.lists[0].remoteId + "|congso-01");
    server.db.mine.set(v1.mine[0].remoteId, { id: v1.mine[0].remoteId, vi: "không gấp", en: "No rush", user: "user-a" });
    storage.setItem(V1_KEY, JSON.stringify(v1));
    await store.setUser(A);
    expect(server.db.lists.size).toBe(1);
    expect(server.db.mine.size).toBe(1);
    expect(server.db.favorites.has("user-a|chao-01")).toBe(true);
    expect(storage.getItem(V1_KEY)).toBe(null);
  });

  it("signed out: data mirrored from someone's account is not handed to the next visitor", () => {
    storage.setItem(V1_KEY, JSON.stringify(v1));
    store.migrateGuestV1();
    expect(store.state.fav).toEqual([]);
    expect(store.state.lists).toEqual([]);
  });

  it("signed out: plain guest data is kept", () => {
    storage.setItem(V1_KEY, JSON.stringify({ fav: ["chao-02"], lists: [{ id: "l1", name: "X", items: ["a"] }], mine: [] }));
    store.migrateGuestV1();
    expect(store.state.fav).toEqual(["chao-02"]);
    expect(store.state.lists[0].name).toBe("X");
    expect(store.state.lists[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("cross-tab", () => {
  it("a second tab sees the first tab's queued change and does not lose it", async () => {
    const shared = storage.map;
    const tab2 = createStore({ storage: memStorage(shared), remote: server.remote, timers: noTimers });
    await store.setUser(A);
    await tab2.setUser(A);
    server.offline = true;
    store.apply({ t: "fav+", e: "x1" });
    tab2.apply({ t: "fav+", e: "x2" });
    store.onStorage("hieuy:u:user-a:ob");
    expect(store.state.fav.sort()).toEqual(["x1", "x2"]);
    server.offline = false;
    await store.flush();
    expect([...server.db.favorites].sort()).toEqual(["user-a|x1", "user-a|x2"]);
  });
});

describe("pure helpers", () => {
  it("mergeOps is empty when nothing new would be added", () => {
    const s = applyAll(emptyState(), [{ t: "fav+", e: "a" }, { t: "list+", id: "L", name: "n" }, { t: "item+", l: "L", e: "a" }]);
    expect(mergeOps(s, s)).toEqual([]);
  });
  it("fromV1 tolerates garbage", () => {
    expect(fromV1(null, { signedIn: false })).toEqual(emptyState());
    expect(fromV1({ fav: "x", lists: [null, 3] }, { signedIn: true }).lists).toEqual([]);
  });
});
