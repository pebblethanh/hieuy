/* HieuRoi notebook store: favourites, lists, "Câu của tôi" and review progress.

   How it stays correct:
   - Signed out, everything lives in one "guest" record on this device.
   - Signed in, the device keeps two things per account: `base` (the last copy known to be on
     the server) and an `outbox` (changes not yet confirmed by the server). What you see is
     base + outbox replayed on top, so a refresh from the server never hides unsent changes.
   - Every change is an operation with a client-made id, and every operation is idempotent
     (upserts and deletes by key). Sending one twice, from two tabs or after a crash, is harmless.
   - Failed sends stay in the outbox and are retried with backoff and when the browser comes
     back online. Only errors the server will never accept (e.g. a deleted entry) are dropped.
   - On sign-in, guest data is merged into the account (union, lists matched by name), never
     overwritten, and the guest record is cleared, but only when the person said yes
     (setUser(user, { merge })): on a shared device it may be someone else's. Said no, the guest
     record stays on the device, apart from the account. Sign-out deletes the account's copy from
     this device, so the next person on a shared computer starts empty.

   Nothing here touches the DOM or Supabase directly: storage and remote are passed in,
   which keeps it testable (see tests/store.test.js). */

export const V1_KEY = "hieuy-v1";
const GUEST = "hieuy:guest";
const baseKey = (uid) => `hieuy:u:${uid}`;
const obKey = (uid) => `hieuy:u:${uid}:ob`;

export function uuid() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (Math.random() * 16) >> (c / 4)).toString(16));
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function emptyState() {
  return { fav: [], lists: [], mine: [], review: {} };
}
export function isEmpty(s) {
  return !s.fav.length && !s.lists.length && !s.mine.length && !Object.keys(s.review).length;
}
function clone(s) {
  return {
    fav: s.fav.slice(),
    lists: s.lists.map((l) => ({ id: l.id, name: l.name, items: l.items.slice() })),
    mine: s.mine.map((m) => ({ ...m })),
    review: { ...s.review },
  };
}
function sane(s) {
  const e = emptyState();
  if (!s || typeof s !== "object") return e;
  return {
    fav: Array.isArray(s.fav) ? s.fav.filter((x) => typeof x === "string") : [],
    lists: Array.isArray(s.lists) ? s.lists.filter((l) => l && l.id && typeof l.name === "string")
      .map((l) => ({ id: l.id, name: l.name, items: Array.isArray(l.items) ? l.items : [] })) : [],
    mine: Array.isArray(s.mine) ? s.mine.filter((m) => m && m.id && typeof m.vi === "string") : [],
    review: s.review && typeof s.review === "object" ? s.review : {},
  };
}
const sameName = (a, b) => a.trim().toLocaleLowerCase("vi") === b.trim().toLocaleLowerCase("vi");

/* ---------- operations ---------- */
/* fav+ {e} · fav- {e} · list+ {id,name} · list- {id} · item+ {l,e} · item- {l,e}
   mine+ {m:{id,vi,en,note,link,at}} · mine- {id} · rev {e,b,d} */

export function applyOp(state, op) {
  const s = clone(state);
  switch (op.t) {
    case "fav+": if (!s.fav.includes(op.e)) s.fav.push(op.e); break;
    case "fav-": s.fav = s.fav.filter((x) => x !== op.e); break;
    case "list+": {
      const l = s.lists.find((x) => x.id === op.id);
      if (l) l.name = op.name; else s.lists.push({ id: op.id, name: op.name, items: [] });
      break;
    }
    case "list-": s.lists = s.lists.filter((x) => x.id !== op.id); break;
    case "item+": { const l = s.lists.find((x) => x.id === op.l); if (l && !l.items.includes(op.e)) l.items.push(op.e); break; }
    case "item-": { const l = s.lists.find((x) => x.id === op.l); if (l) l.items = l.items.filter((x) => x !== op.e); break; }
    case "mine+": {
      const i = s.mine.findIndex((x) => x.id === op.m.id);
      if (i >= 0) s.mine[i] = { ...s.mine[i], ...op.m }; else s.mine.unshift({ ...op.m });
      break;
    }
    case "mine-": s.mine = s.mine.filter((x) => x.id !== op.id); break;
    case "rev": s.review[op.e] = { b: op.b, d: op.d }; break;
  }
  return s;
}
export const applyAll = (state, ops) => ops.reduce(applyOp, state);

/** Operations that add `extra` (guest data) into `into` (the account) without losing anything. */
export function mergeOps(into, extra) {
  const ops = [];
  extra.fav.forEach((e) => { if (!into.fav.includes(e)) ops.push({ t: "fav+", e }); });
  extra.lists.forEach((gl) => {
    const target = into.lists.find((l) => l.id === gl.id) || into.lists.find((l) => sameName(l.name, gl.name));
    if (target) gl.items.forEach((e) => { if (!target.items.includes(e)) ops.push({ t: "item+", l: target.id, e }); });
    else {
      ops.push({ t: "list+", id: gl.id, name: gl.name });
      gl.items.forEach((e) => ops.push({ t: "item+", l: gl.id, e }));
    }
  });
  // oldest first, so they end up in the same order as on the guest side (mine+ prepends)
  extra.mine.slice().reverse().forEach((m) => {
    const dup = into.mine.some((x) => x.id === m.id ||
      (x.vi === m.vi && (x.en || "") === (m.en || "") && (x.note || "") === (m.note || "") && (x.link || "") === (m.link || "")));
    if (!dup) ops.push({ t: "mine+", m: { ...m } });
  });
  Object.entries(extra.review).forEach(([e, r]) => {
    const cur = into.review[e];
    if (!cur || r.b > cur.b) ops.push({ t: "rev", e, b: r.b, d: r.d });
  });
  return ops;
}

/** Turn the old single-record format into a state with UUID ids. Items that were already
    synced to an account (they carry a remoteId) keep that id, so re-sending them is a no-op. */
export function fromV1(v1, { signedIn }) {
  const s = emptyState();
  if (!v1 || typeof v1 !== "object") return s;
  const lists = Array.isArray(v1.lists) ? v1.lists : [], mine = Array.isArray(v1.mine) ? v1.mine : [];
  const synced = lists.some((l) => l && l.remoteId) || mine.some((m) => m && m.remoteId);
  // Signed out but the data was mirrored from an account: it belongs to whoever used to be
  // signed in and is already on the server. Don't hand it to the next person.
  if (!signedIn && synced) return s;
  s.fav = Array.isArray(v1.fav) ? v1.fav.filter((x) => typeof x === "string") : [];
  s.lists = lists.filter((l) => l && typeof l.name === "string").map((l) => ({
    id: UUID_RE.test(l.remoteId || "") ? l.remoteId : uuid(), name: l.name, items: Array.isArray(l.items) ? l.items.slice() : [],
  }));
  const now = Date.now();
  s.mine = mine.filter((m) => m && typeof m.vi === "string").map((m, i) => ({
    id: UUID_RE.test(m.remoteId || "") ? m.remoteId : uuid(),
    vi: m.vi, en: m.en || "", note: m.note || "", link: m.link || "", at: now - i,
  }));
  return s;
}

/* ---------- the store ---------- */

export function createStore({ storage, remote, onChange = () => {}, onNotice = () => {}, locks = null, timers = globalThis }) {
  const read = (k, d) => { try { const v = storage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };
  const drop = (k) => { try { storage.removeItem(k); } catch { /* ignore */ } };

  let uid = null;          // signed-in user id, or null for guest
  let state = sane(read(GUEST, null));
  let starting = null;     // { uid, promise } while setUser() is in progress
  let flushing = null;
  let retryTimer = null, retryDelay = 2000;
  let pulled = false;      // got a fresh copy from the server this session

  const outbox = () => (uid ? read(obKey(uid), []) : []);
  const base = () => sane(uid ? read(baseKey(uid), null) : null);
  function recompute() {
    state = uid ? applyAll(base(), outbox()) : sane(read(GUEST, null));
    onChange(state);
  }

  /** Make a change. Shows immediately; when signed in it is queued and sent to the server. */
  function apply(op) {
    if (!uid) {
      state = applyOp(state, op);
      write(GUEST, state);
      onChange(state);
      return;
    }
    const ob = outbox();
    ob.push({ ...op, k: uuid() });
    write(obKey(uid), ob);
    state = applyOp(state, op);
    onChange(state);
    flush();
  }

  function scheduleRetry() {
    if (retryTimer) return;
    retryTimer = timers.setTimeout(() => { retryTimer = null; flush(); }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 60000);
  }

  async function flushNow(forUid) {
    for (;;) {
      if (uid !== forUid) return;
      const ob = read(obKey(forUid), []);
      if (!ob.length) { retryDelay = 2000; return; }
      const op = ob[0];
      let res;
      try { await remote.send(forUid, op); res = "ok"; } catch (err) { res = err && err.permanent ? "drop" : "retry"; }
      if (res === "retry") { scheduleRetry(); return; }
      // read again: another tab may have changed the outbox while we were waiting
      const now = read(obKey(forUid), []);
      if (now.length && now[0].k === op.k) now.shift();
      write(obKey(forUid), now);
      if (res === "ok") write(baseKey(forUid), applyOp(sane(read(baseKey(forUid), null)), op));
      else onNotice("drop", op);
      if (uid === forUid) recompute();
    }
  }

  /** Send queued changes, one at a time, in order. Safe to call any time. */
  let again = false;
  function flush() {
    if (!uid) return Promise.resolve();
    if (flushing) { again = true; return flushing; }
    const forUid = uid;
    const run = () => flushNow(forUid);
    const once = () => (locks ? locks.request(`hieuy-flush-${forUid}`, run) : run()).catch(() => {});
    flushing = (async () => {
      do { again = false; await once(); } while (again && uid === forUid);
    })().finally(() => { flushing = null; });
    return flushing;
  }

  /** Fetch the account's notebook from the server and show it with unsent changes on top. */
  async function pull() {
    if (!uid) return false;
    const forUid = uid;
    try {
      const remoteState = sane(await remote.pull(forUid));
      if (uid !== forUid) return false;
      write(baseKey(forUid), remoteState);
      pulled = true;
      recompute();
      return true;
    } catch {
      return false;
    }
  }

  /** What a guest saved on this device (with the old format folded in), for the sign-in question. */
  function guestData() {
    const guest = sane(read(GUEST, null));
    const v1 = read(V1_KEY, null);
    return v1 ? applyAll(guest, mergeOps(guest, fromV1(v1, { signedIn: true }))) : guest;
  }

  async function start(user, merge) {
    const forUid = user.id;
    uid = forUid;
    pulled = false;
    recompute();                          // cached copy first: instant, works offline
    const ok = await pull();
    if (uid !== forUid) return;
    if (merge) adopt(forUid);
    recompute();
    await flush();
    if (!ok && uid === forUid) onNotice("offline");
  }

  /** Add what was saved on this device while signed out to the account, and clear it here. */
  function adopt(forUid = uid) {
    if (!forUid || uid !== forUid) return;
    const extra = guestData();
    if (!isEmpty(extra)) {
      // read again now: another tab may have added the same things meanwhile
      const ops = mergeOps(applyAll(base(), outbox()), extra).map((op) => ({ ...op, k: uuid() }));
      if (ops.length) write(obKey(forUid), outbox().concat(ops));
      if (ops.some((o) => o.t === "fav+" || o.t === "list+" || o.t === "mine+")) onNotice("merged", ops.length);
    }
    drop(GUEST);
    drop(V1_KEY);
    recompute();
    flush();
  }

  /** Called with the signed-in user, or null. Safe to call repeatedly with the same user.
      `merge`: add this device's guest data to the account (asked first, see core.js). */
  function setUser(user, { merge = true } = {}) {
    const next = user && user.id ? user.id : null;
    if (starting && starting.uid === next) return starting.promise;
    if (next === uid && (next === null || starting === null)) return Promise.resolve();
    if (!next) {
      // Session ended without an explicit sign-out (e.g. expired): keep the account's copy
      // and its outbox so nothing is lost when they sign back in; show the guest notebook.
      uid = null; starting = null;
      if (retryTimer) { timers.clearTimeout(retryTimer); retryTimer = null; }
      recompute();
      return Promise.resolve();
    }
    const promise = start(user, merge).finally(() => { if (starting && starting.promise === promise) starting = null; });
    starting = { uid: next, promise };
    return promise;
  }

  /** Before signing out. Tries to send pending changes; returns how many are still unsent. */
  async function settle() {
    if (!uid) return 0;
    await flush();
    return outbox().length;
  }

  /** After an explicit sign-out or account deletion: remove this account's data from the device. */
  function forget(forUid) {
    drop(baseKey(forUid));
    drop(obKey(forUid));
    if (uid === forUid) { uid = null; starting = null; recompute(); }
  }

  /** One-time upgrade from the old format, for visitors who are not signed in. */
  function migrateGuestV1() {
    const v1 = read(V1_KEY, null);
    if (!v1) return;
    const add = fromV1(v1, { signedIn: false });
    const guest = sane(read(GUEST, null));
    write(GUEST, applyAll(guest, mergeOps(guest, add)));
    drop(V1_KEY);
    if (!uid) recompute();
  }

  /** Another tab changed storage: show the same thing here. */
  function onStorage(key) {
    if (key == null || key === GUEST || (uid && (key === baseKey(uid) || key === obKey(uid)))) recompute();
  }

  return {
    get state() { return state; },
    get uid() { return uid; },
    get pending() { return outbox().length; },
    guestData, adopt,
    get synced() { return pulled; },
    apply, flush, pull, setUser, settle, forget, migrateGuestV1, onStorage,
    hasV1: () => read(V1_KEY, null) != null,
  };
}
