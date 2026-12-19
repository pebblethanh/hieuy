/* Shared browser code: the notebook store, sign-in, account menu, theme, speech, toasts. */
import { createStore, isEmpty } from "../lib/store.js";
import { load as loadProgress, save as saveProgress, loadLegacy, merge as mergeProgress, totalXp, LEGACY_KEY, keyOf as progressKey } from "../lib/progress.js";
import { createRemote } from "../lib/remote.js";
import { SUPABASE } from "../config.js";
import { esc } from "../lib/text.js";
import { hoi } from "../lib/views.js";
import { spoken, clipKey, clipUrl, MANIFEST } from "../lib/audio.js";

/* ---------- Supabase (loaded lazily so pages paint without it) ---------- */
let sbPromise = null;
export function supabase() {
  if (!SUPABASE.url || !SUPABASE.anonKey) return Promise.resolve(null);
  sbPromise ||= import("@supabase/supabase-js")
    .then(({ createClient }) => createClient(SUPABASE.url, SUPABASE.anonKey))
    .catch(() => null);
  return sbPromise;
}
const lazyRemote = {
  async pull(uid) { const sb = await supabase(); if (!sb) throw new Error("no backend"); return createRemote(sb).pull(uid); },
  async send(uid, op) { const sb = await supabase(); if (!sb) throw new Error("no backend"); return createRemote(sb).send(uid, op); },
};

/* ---------- store ---------- */
const subs = new Set();
export function onState(fn) { subs.add(fn); return () => subs.delete(fn); }
export const store = createStore({
  storage: window.localStorage,
  remote: lazyRemote,
  locks: navigator.locks || null,
  onChange: (s) => subs.forEach((fn) => { try { fn(s); } catch (e) { console.error(e); } }),
  onNotice: (kind, info) => {
    if (kind === "drop") { console.warn("HieuRoi: server refused a change", info); toast("Một thay đổi không lưu lên máy chủ được"); }
    if (kind === "merged") toast("Đã gộp sổ tay trên máy này vào tài khoản");
    if (kind === "offline") toast("Đang ngoại tuyến. Thay đổi sẽ đồng bộ khi có mạng");
    paintAcct();
  },
});
addEventListener("online", () => { store.flush(); store.pull(); });
addEventListener("storage", (e) => store.onStorage(e.key));
let lastPull = Date.now();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && store.uid && Date.now() - lastPull > 60000) { lastPull = Date.now(); store.pull(); }
});

/* ---------- auth ---------- */
let user = null, authKnown = false, acctOpen = false;
export const currentUser = () => user;
const authSubs = new Set();
export function onAuth(fn) { authSubs.add(fn); if (authKnown) fn(user); }

function setUser(u) {
  const fresh = u && (!user || user.id !== u.id) && authKnown;
  user = u;
  authKnown = true;
  if (u) {
    // A friendly hello after coming back from Google (set by the sign-in page).
    let justIn = false;
    try {
      // On the sign-in page, which is about to send the visitor on, keep it for the next page.
      const leaving = document.body.dataset.page === "login" && sessionStorage.getItem("hieuy-next") !== null;
      justIn = !leaving && sessionStorage.getItem("hieuy-hello") === "1";
      if (justIn) sessionStorage.removeItem("hieuy-hello");
      if (document.body.dataset.page !== "login") sessionStorage.removeItem("hieuy-next");
    } catch { /* ignore */ }
    if (justIn || fresh) {
      const md = u.user_metadata || {};
      const first = String(md.full_name || md.name || "").trim().split(/\s+/).pop();
      setTimeout(() => toast(first ? `Chào ${first}! Sổ tay của bạn đã được đồng bộ` : "Đã đăng nhập. Sổ tay của bạn đã được đồng bộ"), 300);
    }
  }
  if (!u) store.migrateGuestV1();
  (u ? signedIn(u) : store.setUser(null)).finally(paintAcct);
  paintAcct();
  authSubs.forEach((fn) => fn(u));
}

/* ---------- what a guest saved on this device ----------
   On a shared device it may belong to someone else, so it joins an account only when the person
   signing in says so. Said no, it stays on the device (as the guest notebook) and is not asked
   about again until it changes. */
const skipKey = (uid) => `hieuy:u:${uid}:skip`;
/** This device's guest data: counts for the question, or null when there is nothing. */
export function deviceData() {
  const g = store.guestData(), legacy = loadLegacy();
  if (isEmpty(g) && !legacy) return null;
  return {
    fav: g.fav.length, lists: g.lists.length, mine: g.mine.length, review: Object.keys(g.review).length,
    xp: legacy ? totalXp(legacy) : 0,
    sig: JSON.stringify([g, legacy]),
  };
}
function deviceSummary(d) {
  return [
    d.fav && `${d.fav} câu yêu thích`, d.lists && `${d.lists} danh sách`, d.mine && `${d.mine} câu của tôi`,
    d.review && `${d.review} câu đang ôn`, d.xp && `${d.xp} XP`,
  ].filter(Boolean).join(", ");
}
/** Add this device's guest data to the signed-in account (after asking, or when asked to). */
export function adoptDevice(uid = user && user.id) {
  if (!uid) return;
  const legacy = loadLegacy();
  if (legacy) {
    saveProgress(mergeProgress(loadProgress(uid), { ...legacy, setAt: 0 }), uid);
    try { localStorage.removeItem(LEGACY_KEY); } catch { /* ignore */ }
  }
  try { localStorage.removeItem(skipKey(uid)); } catch { /* ignore */ }
  store.adopt(uid);
  if (legacy) dispatchEvent(new Event("hieuy-progress")); // Ôn tập and the welcome page repaint and sync it
}
/** Guest data this account said no to (shown in Sổ tay, with a way to add it after all). */
export function skippedDevice() {
  const d = user && deviceData();
  if (!d) return null;
  try { return localStorage.getItem(skipKey(user.id)) === d.sig ? d : null; } catch { return null; }
}
async function signedIn(u) {
  // the sign-in page is about to send the visitor on: ask on the page they land on
  try { if (document.body.dataset.page === "login" && sessionStorage.getItem("hieuy-next") !== null) return; } catch { /* ignore */ }
  const d = deviceData();
  let skipped = false;
  try { skipped = !!d && localStorage.getItem(skipKey(u.id)) === d.sig; } catch { /* ignore */ }
  if (!d || skipped) return store.setUser(u, { merge: false });
  const yes = await ask({
    title: "Thêm dữ liệu trên máy này vào tài khoản?",
    body: `Máy này có ${deviceSummary(d)}, lưu khi chưa đăng nhập. Nếu là của bạn, hãy thêm vào tài khoản. Nếu là của người khác dùng chung máy, chọn “Không”: dữ liệu vẫn để lại trên máy, không vào tài khoản của bạn.`,
    ok: "Thêm vào tài khoản", cancel: "Không, để lại trên máy", mood: "think",
  });
  if (!user || user.id !== u.id) return;
  if (!yes) { try { localStorage.setItem(skipKey(u.id), d.sig); } catch { /* ignore */ } }
  await store.setUser(u, { merge: false });
  if (yes) adoptDevice(u.id);
}
/* Supabase is about 60 KB of script that a guest never uses. Load it at start only when there may be a
   session: one saved by an earlier sign-in, a return from Google, or the sign-in page itself. A guest
   gets it later, when they press sign in or another tab signs in. */
const SB_KEY = SUPABASE.url ? `sb-${new URL(SUPABASE.url).hostname.split(".")[0]}-auth-token` : "";
function maySignedIn() {
  if (document.body.dataset.page === "login") return true;
  if (/[#?&](access_token|code|error|error_code|error_description)=/.test(location.search + location.hash)) return true;
  try { return Object.keys(localStorage).some((k) => k.startsWith(SB_KEY)); } catch { return true; }
}
let authStarted = false;
export function initAuth() {
  if (!SUPABASE.url || !SUPABASE.anonKey || maySignedIn()) return startAuth();
  setUser(null);
  addEventListener("storage", (e) => { if (e.key && e.key.startsWith(SB_KEY) && e.newValue) startAuth(); });
}
function startAuth() {
  if (authStarted) return;
  authStarted = true;
  supabase().then((sb) => {
    if (!sb) { setUser(null); return; }
    // Supabase fires INITIAL_SESSION right away, then SIGNED_IN / SIGNED_OUT / TOKEN_REFRESHED.
    // Supabase calls must not run inside this callback, hence setTimeout.
    sb.auth.onAuthStateChange((_evt, session) => {
      const u = (session && session.user) || null;
      setTimeout(() => { if ((u && u.id) !== (user && user.id) || !authKnown) setUser(u); else { user = u; paintAcct(); } }, 0);
    });
  });
}
export async function signIn() {
  try { sessionStorage.setItem("hieuy-hello", "1"); } catch { /* ignore */ }
  const sb = await supabase();
  if (!sb) return toast("Chưa kết nối được máy chủ đăng nhập");
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
  if (error) toast("Không mở được trang đăng nhập Google");
}
export async function signOut() {
  const sb = await supabase();
  if (!sb || !user) return;
  const uid = user.id;
  const left = await store.settle();
  if (left && !(await ask({ title: "Vẫn đăng xuất?", body: `Còn ${left} thay đổi chưa đồng bộ được (có thể do mất mạng). Đăng xuất bây giờ sẽ mất các thay đổi này.`, ok: "Vẫn đăng xuất", cancel: "Ở lại", danger: true }))) return;
  await sb.auth.signOut().catch(() => {});
  forgetDevice(uid);
  setUser(null);
  toast("Đã đăng xuất");
}
export async function deleteAccount() {
  const sb = await supabase();
  if (!sb || !user) return false;
  const uid = user.id;
  const { error } = await sb.rpc("delete_my_account");
  if (error) {
    console.error(error);
    toast("Chưa xóa được tài khoản. Hãy thử lại sau");
    return false;
  }
  await sb.auth.signOut({ scope: "local" }).catch(() => {});
  forgetDevice(uid);
  setUser(null);
  return true;
}

/** For a guest pressing something that needs an account (Ôn tập): say why, offer Google sign-in. */
export async function needLogin(body) {
  if (await ask({ title: "Đăng nhập để ôn tập", body, ok: "Đăng nhập bằng Google", cancel: "Để sau", mood: "wave" })) signIn();
}

/** After signing out: nothing of this account stays on the device. */
function forgetDevice(uid) {
  store.forget(uid);
  for (const k of [progressKey(uid), skipKey(uid), `hieuy:new-today:${uid}`]) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
}

/* ---------- account menu (a disclosure: button + panel) ---------- */
export function paintAcct() {
  // Links that only make sense signed out (e.g. "Đăng nhập" in the footer).
  document.querySelectorAll("[data-guest-only]").forEach((a) => { a.hidden = !!user; });
  document.querySelectorAll("[data-user-only]").forEach((a) => { a.hidden = !user; });
  const el = document.getElementById("acct");
  if (!el) return;
  if (!SUPABASE.url) { el.innerHTML = ""; return; }
  if (!authKnown) { el.innerHTML = ""; return; }
  if (!user) {
    // The sign-in page explains what an account is for; it comes back here afterwards.
    el.innerHTML = document.body.dataset.page === "login" ? ""
      : `<a class="btn sm" href="/dang-nhap?next=${encodeURIComponent(location.pathname + location.search)}">Đăng nhập</a>`;
    return;
  }
  const md = user.user_metadata || {};
  const name = md.full_name || md.name || user.email || "Bạn";
  const pic = md.avatar_url && /^https:\/\//.test(md.avatar_url) ? md.avatar_url : "";
  const avatar = pic ? `<img src="${esc(pic)}" alt="" width="26" height="26" referrerpolicy="no-referrer">` : `<span class="av">${esc(name.charAt(0).toUpperCase())}</span>`;
  const pending = store.pending;
  const status = pending ? `Đang chờ đồng bộ ${pending} thay đổi` : store.synced ? "Sổ tay đã đồng bộ" : "Đang đồng bộ…";
  const focusedInside = el.contains(document.activeElement) && document.activeElement.dataset.accttoggle != null;
  el.innerHTML = `<div class="acct-wrap">
    <button type="button" class="acct-btn" data-accttoggle aria-expanded="${acctOpen}" aria-controls="acct-menu" aria-label="Tài khoản: ${esc(name)}" title="${esc(name)}">${avatar}</button>
    <div class="acct-menu" id="acct-menu"${acctOpen ? "" : " hidden"}>
      <div class="acct-who"><span class="acct-avatar-lg">${avatar}</span><span><b>${esc(name)}</b>${user.email ? `<small>${esc(user.email)}</small>` : ""}</span></div>
      <p class="acct-note">${status}</p>
      <a class="acct-item" href="/so-tay">Sổ tay của bạn</a>
      <a class="acct-item" href="/rieng-tu#xoa-tai-khoan">Quyền riêng tư và tài khoản</a>
      <button type="button" class="acct-item" data-signout>Đăng xuất</button>
    </div></div>`;
  if (focusedInside) el.querySelector("[data-accttoggle]").focus();
}
onState(() => { if (acctOpen) paintAcct(); });
function setAcctOpen(open, focusBtn) {
  acctOpen = open;
  paintAcct();
  if (focusBtn) document.querySelector("[data-accttoggle]")?.focus();
  else if (open) document.querySelector("#acct-menu .acct-item")?.focus();
}

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- theme ----------
   Follows the device setting until the visitor picks one with the toggle; the pick is saved and
   shared across tabs. Switching grows a circle of the new theme out of the toggle button
   (View Transitions; an instant switch where unsupported or with reduced motion). */
const THEME_KEY = "hieuy-theme";
const PAPER = { light: "#F5F2EA", dark: "#0b0c10" };
const osDark = matchMedia("(prefers-color-scheme: dark)");
const curTheme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const savedTheme = () => { try { const t = localStorage.getItem(THEME_KEY); return t === "dark" || t === "light" ? t : null; } catch { return null; } };

export function paintThemeBtn() {
  const b = document.getElementById("themeBtn");
  if (!b) return;
  const next = curTheme() === "dark" ? "sáng" : "tối";
  b.setAttribute("aria-label", `Chuyển sang giao diện ${next}`);
  b.title = `Giao diện ${next}`;
}
function setThemeNow(t) {
  const root = document.documentElement;
  if (t === "dark") root.dataset.theme = "dark"; else delete root.dataset.theme;
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", PAPER[t]);
  paintThemeBtn();
}
function switchTheme(t, from) {
  const root = document.documentElement;
  if (t === curTheme()) return;
  root.classList.add("theme-switch");          // no colour transitions mid-switch
  const done = () => requestAnimationFrame(() => root.classList.remove("theme-switch"));
  if (!document.startViewTransition || reduce || !from) { setThemeNow(t); done(); return; }
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(() => setThemeNow(t));
  vt.ready.then(() => root.animate(
    { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 560, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
  )).catch(() => {});
  vt.finished.finally(done);
}
function pickTheme(t, from) {
  try { localStorage.setItem(THEME_KEY, t); } catch { /* ignore */ }
  switchTheme(t, from);
}
osDark.addEventListener?.("change", (e) => { if (!savedTheme()) switchTheme(e.matches ? "dark" : "light"); });
addEventListener("storage", (e) => { if (e.key === THEME_KEY) switchTheme(savedTheme() || (osDark.matches ? "dark" : "light")); });

export const hoiHtml = hoi;

/* ---------- confirm dialog (instead of the browser's confirm()) ---------- */
/** Asks a yes/no question in the app's style. Resolves true if confirmed.
    ask({ title, body, ok: "Xóa", cancel: "Hủy", danger: true }) */
export function ask({ title, body = "", ok = "Đồng ý", cancel = "Hủy", danger = false, mood = "think" }) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "ask";
    dlg.setAttribute("aria-labelledby", "ask-h");
    dlg.innerHTML = `<div class="ask-art">${hoi(mood)}</div>
      <h2 id="ask-h">${esc(title)}</h2>${body ? `<p>${esc(body)}</p>` : ""}
      <div class="ask-acts"><button type="button" class="btn" value="no">${esc(cancel)}</button><button type="button" class="btn ${danger ? "danger" : "pri"}" value="yes">${esc(ok)}</button></div>`;
    document.body.appendChild(dlg);
    let answer = false;
    dlg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) { answer = b.value === "yes"; dlg.close(); }
      else if (e.target === dlg) dlg.close(); // click on the backdrop
    });
    dlg.addEventListener("close", () => { dlg.remove(); resolve(answer); });
    dlg.showModal();
    dlg.querySelector('[value="no"]').focus(); // the safe choice has focus
  });
}

/* ---------- toast ---------- */
let tt = null;
/** A short message at the bottom. With `action` (e.g. "Hoàn tác") it carries a button that runs
    `onAction`, and stays up longer so there is time to press it. */
export function toast(msg, { action, onAction } = {}) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.innerHTML = hoi("happy") + "<span>" + esc(msg) + "</span>" + (action ? `<button type="button" class="toast-act">${esc(action)}</button>` : "");
  t.classList.toggle("act", !!action);
  t.classList.add("show");
  const hide = () => t.classList.remove("show", "act");
  if (action) t.querySelector(".toast-act").addEventListener("click", () => { hide(); onAction?.(); }, { once: true });
  clearTimeout(tt);
  tt = setTimeout(hide, action ? 6000 : 2200);
}

/* ---------- speech: pick the best English voice the device has ---------- */
let voice = null, voicesLoaded = false, warned = false;
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const all = speechSynthesis.getVoices();
  if (!all.length) return;
  voicesLoaded = true;
  const en = all.filter((v) => /^en([-_]|$)/i.test(v.lang));
  const score = (v) => (/^en[-_]US/i.test(v.lang) ? 4 : /^en[-_](GB|AU|CA)/i.test(v.lang) ? 2 : 0)
    + (/natural|neural|premium|enhanced|google us english|samantha|aria|jenny|ava|allison/i.test(v.name) ? 5 : 0)
    + (v.localService ? 1 : 0);
  voice = en.sort((a, b) => score(b) - score(a))[0] || null;
}
if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.addEventListener?.("voiceschanged", pickVoice); }
let playing = null;
/* Recorded clips (natural voice) when the sentence has one; the device's voice otherwise. */
let clips = null, clipVoice = "", clipsLoading = null, audio = null;
export function loadClips() {
  if (!clipsLoading) {
    clipsLoading = fetch(MANIFEST).then((r) => (r.ok ? r.json() : null)).then((m) => {
      if (m && Array.isArray(m.clips) && m.voice) { clips = new Set(m.clips); clipVoice = m.voice; }
    }).catch(() => {});
  }
  return clipsLoading;
}
function setPlaying(btn) {
  if (playing && playing !== btn) playing.classList.remove("ing");
  playing = btn || null;
  if (btn) btn.classList.add("ing");
}
function donePlaying(btn) {
  if (!btn) return;
  btn.classList.remove("ing");
  if (playing === btn) playing = null;
}
function stopAll() {
  if (audio) { audio.onended = audio.onerror = audio.onpause = null; audio.pause(); }
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
export function speak(text, btn, slow = false) {
  const words = spoken(text);
  stopAll();
  const key = clips && clipKey(clipVoice, words);
  if (key && clips.has(key)) {
    audio = audio || new Audio();
    audio.src = clipUrl(key);
    // "Nghe chậm": the same clip at 70%, pitch kept (browsers keep it by default).
    audio.defaultPlaybackRate = audio.playbackRate = slow ? 0.7 : 1;
    setPlaying(btn);
    const fallback = () => { audio.onerror = null; speakDevice(words, btn, slow); };
    audio.onended = audio.onpause = () => donePlaying(btn);
    audio.onerror = fallback;
    audio.play().catch((e) => { if (e && e.name !== "AbortError") fallback(); });
    return;
  }
  speakDevice(words, btn, slow);
}
function speakDevice(words, btn, slow = false) {
  if (!("speechSynthesis" in window)) { donePlaying(btn); return toast("Trình duyệt này chưa hỗ trợ đọc to"); }
  if (voicesLoaded && !voice && !warned) { warned = true; toast("Máy chưa có giọng đọc tiếng Anh. Hãy thêm trong Cài đặt › Ngôn ngữ"); }
  const u = new SpeechSynthesisUtterance(words);
  u.lang = voice ? voice.lang : "en-US";
  if (voice) u.voice = voice;
  u.rate = slow ? 0.62 : 0.92;
  setPlaying(btn);
  if (btn) u.onend = u.onerror = () => donePlaying(btn);
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

/* ---------- DOM helpers ---------- */
/** Replace an element's content without losing keyboard focus on the control you were using. */
export function renderInto(el, html) {
  const a = document.activeElement;
  let sel = null;
  if (a && a !== document.body && el.contains(a)) {
    if (a.id) sel = "#" + CSS.escape(a.id);
    else {
      const attrs = [...a.attributes].filter((x) => x.name.startsWith("data-") || x.name === "name");
      if (attrs.length) sel = a.tagName.toLowerCase() + attrs.map((x) => `[${x.name}="${CSS.escape(x.value)}"]`).join("");
    }
  }
  el.innerHTML = html;
  if (sel) el.querySelector(sel)?.focus({ preventScroll: true });
  reveal(el);
}

let io = null;
export function reveal(root = document) {
  const els = root.querySelectorAll("[data-reveal]:not(.show)");
  if (!els.length) return;
  if (reduce || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("show")); return; }
  io ||= new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("show"); io.unobserve(en.target); }
  }), { rootMargin: "0px 0px -6% 0px", threshold: 0.08 });
  els.forEach((el) => io.observe(el));
}

/** Red dot on rows the visitor has saved. */
export function markSaved(root = document) {
  const fav = new Set(store.state.fav);
  root.querySelectorAll("a.er[data-hw]").forEach((a) => {
    const tg = a.querySelector(".tg");
    const dot = tg && tg.querySelector(".saved-dot");
    const want = fav.has(a.dataset.hw);
    if (want && !dot) tg.insertAdjacentHTML("afterbegin", '<span class="saved-dot" title="Đã lưu"></span>');
    if (!want && dot) dot.remove();
  });
}

let phrasesP = null;
export function loadPhrases() {
  phrasesP ||= fetch("/phrases.json").then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => ({ ...d, byId: new Map(d.entries.map((p) => [p.id, p])) }))
    .catch((e) => { phrasesP = null; throw e; });
  return phrasesP;
}

/* ---------- quick search: the header button, "/" and Ctrl/⌘ K ----------
   On a page with its own search box (Từ điển, the welcome page) they go to that box; anywhere
   else they open a search panel with live suggestions (suggest.js, loaded on first use). */
const QS_HTML = `<dialog class="qs" id="qs" aria-label="Tra nhanh">
<form class="search qs-form" role="search" action="/tu-dien" method="get">
<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
<input name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Tra nhanh: gõ tiếng Việt hoặc tiếng Anh" aria-label="Tra nhanh" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="qs-sug">
<button type="button" class="qs-x" data-qs-close aria-label="Đóng">Esc</button>
</form>
<div class="sug qs-sug" id="qs-sug" role="listbox" aria-label="Gợi ý"></div>
<p class="qs-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> chọn</span><span><kbd>Enter</kbd> mở</span><span><kbd>Esc</kbd> đóng</span><span><kbd>/</kbd> mở lại</span></p>
</dialog>`;
let qs = null;
function openQuickSearch() {
  const own = document.getElementById("q") || document.getElementById("hq");
  if (own) {
    own.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    own.focus({ preventScroll: true });
    own.select();
    return;
  }
  if (!qs) {
    document.body.insertAdjacentHTML("beforeend", QS_HTML);
    const dlg = document.getElementById("qs"), input = dlg.querySelector("input");
    qs = { dlg, input, ready: import("./suggest.js").then(({ attachSuggest }) => {
      qs.s = attachSuggest({ input, box: dlg.querySelector(".qs-sug"), form: dlg.querySelector("form"), id: "qs", max: 7, inline: true });
    }) };
    // A click on the dim backdrop (the dialog itself, outside its box) closes it.
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-qs-close]")) dlg.close(); });
    // Esc closes at once (a search box would otherwise spend the first press clearing itself).
    dlg.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); dlg.close(); } });
    loadPhrases().catch(() => {});
  }
  qs.input.value = "";
  if (!qs.dlg.open) qs.dlg.showModal();
  qs.input.focus();
  qs.ready.then(() => qs.s.update());
}

/* ---------- global wiring ---------- */
export function initCore() {
  paintThemeBtn();
  // Fetch the list of recorded clips once the page is idle, where something can be played.
  if (document.querySelector("[data-say]") || document.body.dataset.page === "review") {
    (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => loadClips());
  }
  reveal();
  markSaved();
  onState(() => markSaved());
  initAuth();

  document.addEventListener("click", (e) => {
    const t = e.target;
    if (acctOpen && !t.closest("#acct")) setAcctOpen(false);
    const a = t.closest("a[data-hw]");
    if (a) {
      // Name the headword so the browser morphs it into the next page's title.
      if (!document.querySelector(".entry")) {
        document.querySelectorAll("[data-hwid]").forEach((x) => (x.style.viewTransitionName = ""));
        const hw = a.querySelector("[data-hwid]") || (a.hasAttribute("data-hwid") ? a : null);
        if (hw) hw.style.viewTransitionName = "hw";
      }
      return;
    }
    const b = t.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (b.id === "themeBtn") return pickTheme(curTheme() === "dark" ? "light" : "dark", b);
    if (d.accttoggle != null) return setAcctOpen(!acctOpen);
    if (d.signin != null) return signIn();
    if (d.signout != null) { setAcctOpen(false); return signOut(); }
    if (d.say) return speak(d.say, b, d.slow != null);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && acctOpen) setAcctOpen(false, true);
    // "/" anywhere you aren't typing, or Ctrl/⌘ K anywhere: search.
    const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); openQuickSearch(); }
    else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector("dialog[open]")) { e.preventDefault(); openQuickSearch(); }
  });
  document.getElementById("qsBtn")?.addEventListener("click", openQuickSearch);
  addEventListener("pageshow", (e) => {
    if (e.persisted) document.querySelectorAll("[data-hwid]").forEach((x) => (x.style.viewTransitionName = ""));
  });
  if ("serviceWorker" in navigator && location.hostname !== "localhost") {
    addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }
}
