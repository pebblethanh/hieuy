/* Sổ tay (src/scripts/book.js): the rules (what counts as saved, a phrase's learning state, the
   sort orders, dictionary matches for "Câu của tôi") and the HTML of each part. No DOM here, so
   the rules can be tested. */
import { esc } from "./text.js";
import { entryUrl, hwHtml, SPK, empty } from "./views.js";
import { sayText } from "./collections.js";
import { LEARNED_BOX } from "./srs.js";
import { searchPlus } from "./search.js";

/* ---------- rules ---------- */

/** Entry ids the visitor saved anywhere: favourites and every list. */
export function savedIds(s) {
  const out = new Set(s.fav);
  s.lists.forEach((l) => l.items.forEach((e) => out.add(e)));
  return out;
}

/** The numbers in the summary strip. `has(id)`: the entry still exists. */
export function overview(s, today, has = () => true) {
  let due = 0, known = 0;
  for (const [e, r] of Object.entries(s.review)) {
    if (!has(e)) continue;
    if (r.d <= today) due++;
    if (r.b >= LEARNED_BOX) known++;
  }
  return { saved: [...savedIds(s)].filter(has).length, due, known, mine: s.mine.length };
}

/** Where a phrase stands in Ôn tập: new (never reviewed), due (to review today), learn, known. */
export function stateOf(r, today) {
  if (!r) return "new";
  if (r.d <= today) return "due";
  return r.b >= LEARNED_BOX ? "known" : "learn";
}
export const STATE_LABEL = { new: "Mới", due: "Cần ôn", learn: "Đang nhớ", known: "Đã thuộc" };

export const SORTS = [["new", "Mới lưu"], ["az", "A–Z"], ["due", "Cần ôn trước"]];
/** `items` in saved order (oldest first, as the store keeps them). */
export function sortItems(items, how, review, today) {
  if (how === "az") return items.slice().sort((a, b) => a.en.localeCompare(b.en, "en", { sensitivity: "base" }));
  if (how === "due") {
    const rank = { due: 0, new: 1, learn: 2, known: 3 };
    return items.map((p, i) => ({ p, i, st: stateOf(review[p.id], today), d: review[p.id]?.d || "" }))
      .sort((a, b) => rank[a.st] - rank[b.st] || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0) || b.i - a.i)
      .map((x) => x.p);
  }
  return items.slice().reverse();
}

/** A "Câu của tôi" link that points at one of our own entries (/e/<slug>), as that entry. */
export function linkedEntry(link, bySlug) {
  if (!link) return null;
  let path;
  try { path = new URL(link, "https://x").pathname; } catch { return null; }
  const m = /^\/e\/([^/]+)$/.exec(path);
  return m ? bySlug.get(decodeURIComponent(m[1])) || null : null;
}

/** Dictionary phrases that likely say a Vietnamese sentence: strong search hits only. */
export function dictMatches(entries, vi, n = 2) {
  const q = (vi || "").trim();
  if (q.length < 2) return [];
  const r = searchPlus(entries, q);
  return r.hits.filter((_, i) => r.scores[i] >= 20).slice(0, n);
}

/** Plain text of a list, one line a phrase, to paste into notes or a flashcard app. */
export const copyText = (rows) => rows.map(([a, b]) => (b ? `${a} — ${b}` : a)).join("\n");

/* ---------- HTML ---------- */

const ICON = {
  list: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M4 12h10M4 17h6M18 14v6M15 17h6"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

/** `o.guest`: signed out, so there is no Ôn tập progress to show. */
export function summaryHtml(o) {
  const tile = (n, label) => `<div class="bk-st"><b>${n}</b><span>${label}</span></div>`;
  if (o.guest) return `<section class="bk-sum" aria-label="Tổng quan sổ tay">` + tile(o.saved, "câu đã lưu") + tile(o.mine, "câu của tôi") + `</section>`;
  const due = o.due
    ? `<a class="bk-st hot" href="/on-tap?bo=all"><b>${o.due}</b><span>cần ôn hôm nay</span><i aria-hidden="true"><span class="w">Ôn ngay </span>→</i></a>`
    : tile(0, "cần ôn hôm nay");
  return `<section class="bk-sum" aria-label="Tổng quan sổ tay">` +
    tile(o.saved, "câu đã lưu") + due + tile(o.known, "câu đã thuộc") + tile(o.mine, "câu của tôi") + `</section>`;
}

/** The chips that pick a part of the notebook. `tabs`: [key, name, count]. */
export function chipsHtml(tabs, cur, formOpen) {
  return `<div class="bk-bar"><div class="bk-chips" role="group" aria-label="Chọn phần sổ tay">` +
    tabs.map(([k, name, n]) => `<button type="button" class="bk-chip${k === "mine" ? " mine-c" : ""}" data-bt="${esc(k)}" aria-pressed="${cur === k}">${esc(name)}<span class="ct">${n}</span></button>`).join("") +
    `<button type="button" class="bk-chip add" data-newlist aria-expanded="${formOpen === "new"}">+ Danh sách mới</button></div></div>` +
    (formOpen === "new" ? listForm("new", "") : "");
}

/** Name a new list, or rename one (`id`). */
export function listForm(id, name) {
  return `<form class="bk-lform" data-lform="${esc(id)}">
    <label class="sr-only" for="bk-lname">${id === "new" ? "Tên danh sách mới" : "Tên mới của danh sách"}</label>
    <input class="inp" id="bk-lname" name="nl" maxlength="30" required autocomplete="off" value="${esc(name)}" placeholder="Ví dụ: Đi làm, Du lịch, Phỏng vấn">
    <button type="submit" class="btn sm pri">${id === "new" ? "Tạo danh sách" : "Lưu tên"}</button>
    <button type="button" class="btn sm" data-lcancel>Hủy</button></form>`;
}

/** Title line of the part on screen, with what you can do with it. */
export function headHtml({ title, n, unit = "câu", tools = "" }) {
  return `<div class="bk-head"><h2>${esc(title)} <span class="bk-n">${n} ${unit}</span></h2><div class="bk-tools">${tools}</div></div>`;
}
export function sortSelect(cur) {
  return `<label class="bk-sort"><span class="sr-only">Sắp xếp</span><select data-sort>${SORTS.map(([k, l]) => `<option value="${k}"${k === cur ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
}

/** One saved phrase. `where`: what removing it takes it out of ("Yêu thích", a list name). */
export function rowHtml(p, st, { where, pop = null }) {
  const say = sayText(p);
  return `<li class="bk-row${pop ? " open" : ""}" data-row="${esc(p.id)}">
    <a class="bk-main" href="${entryUrl(p)}" data-hw="${esc(p.id)}"><span class="hw" lang="en">${hwHtml(p)}</span><span class="mn">${esc(p.vi)}</span></a>
    ${st ? `<span class="bk-mark m-${st}">${STATE_LABEL[st]}</span>` : ""}
    <span class="bk-acts">` +
    (say ? `<button type="button" class="ib" data-say="${esc(say)}" aria-label="Nghe: ${esc(say)}">${SPK}</button>` : "") +
    `<button type="button" class="ib" data-pop="${esc(p.id)}" aria-expanded="${!!pop}" aria-label="Thêm “${esc(p.en)}” vào danh sách">${ICON.list}</button>` +
    `<button type="button" class="ib rm" data-rm="${esc(p.id)}" aria-label="Bỏ “${esc(p.en)}” khỏi ${esc(where)}">${ICON.x}</button></span>` +
    (pop || "") + `</li>`;
}

/** The little panel under a row: tick the lists the phrase is in, or make a new one. */
export function popHtml(p, lists) {
  return `<div class="bk-pop" role="group" aria-label="Danh sách cho “${esc(p.en)}”">` +
    (lists.length ? lists.map((l) => `<label><input type="checkbox" data-tog="${esc(l.id)}" data-e="${esc(p.id)}"${l.items.includes(p.id) ? " checked" : ""}> ${esc(l.name)}</label>`).join("")
      : '<p class="bk-pop-none">Chưa có danh sách nào.</p>') +
    `<form class="newl" data-newl="${esc(p.id)}"><input class="inp" name="nl" maxlength="30" placeholder="Danh sách mới" aria-label="Tên danh sách mới" required><button type="submit" class="btn sm">Tạo</button></form></div>`;
}

/** One of the visitor's own sentences. `linked`: the entry it is tied to; `sugg`: likely entries. */
export function mineHtml(m, { linked = null, sugg = [] } = {}) {
  const say = linked && sayText(linked);
  const ext = !linked && /^https?:\/\//i.test(m.link || "") ? m.link : "";
  return `<div class="mine" data-mine="${esc(m.id)}">
    <div class="vi">${esc(m.vi)}</div>
    <div class="acts"><button type="button" class="del" data-edit="${esc(m.id)}" aria-label="Sửa: ${esc(m.vi)}">Sửa</button><button type="button" class="del" data-del="${esc(m.id)}" aria-label="Xóa: ${esc(m.vi)}">Xóa</button></div>` +
    (linked
      ? `<div class="mine-e"><a class="en" href="${entryUrl(linked)}" lang="en">${hwHtml(linked)}</a>${linked.ipa ? `<span class="ipa">${esc(linked.ipa)}</span>` : ""}${say ? `<button type="button" class="ib" data-say="${esc(say)}" aria-label="Nghe: ${esc(say)}">${SPK}</button>` : ""}<span class="mine-tag">Từ điển</span></div>`
      : m.en ? `<div class="en" lang="en">${esc(m.en)}</div>` : '<div class="wait">Chưa có câu tiếng Anh</div>') +
    (!linked && !m.en && sugg.length
      ? `<div class="mine-sug"><span class="lbl">Từ điển có thể có:</span>${sugg.map((p) => `<span class="ms"><a href="${entryUrl(p)}" lang="en">${hwHtml(p)}</a><span class="mn">${esc(p.vi)}</span><button type="button" class="btn sm" data-use="${esc(m.id)}" data-e="${esc(p.id)}">Dùng câu này</button></span>`).join("")}</div>`
      : "") +
    (m.note ? `<div class="nt">${esc(m.note)}</div>` : "") +
    (ext ? `<div class="nt"><a href="${esc(ext)}" target="_blank" rel="noopener noreferrer nofollow">${esc(ext)}</a></div>` : "") +
    `</div>`;
}

/** The suggestions under the form's Vietnamese box while you type. */
export function liveHtml(sugg, picked) {
  if (picked) {
    return `<div class="mine-live-on"><span class="lbl">Đã nối với từ điển:</span><a href="${entryUrl(picked)}" lang="en">${hwHtml(picked)}</a><button type="button" class="del" data-unpick>Bỏ nối</button></div>`;
  }
  if (!sugg.length) return "";
  return `<span class="lbl">Từ điển có thể có:</span>` +
    sugg.map((p) => `<button type="button" class="mine-pick" data-pick="${esc(p.id)}"><b lang="en">${hwHtml(p)}</b><span>${esc(p.vi)}</span><i>Dùng</i></button>`).join("");
}

export const MINE_FILTERS = [["all", "Tất cả"], ["todo", "Chưa có tiếng Anh"], ["done", "Đã có tiếng Anh"]];

/** Empty notebook: where to find phrases worth saving. */
export function emptyFav() {
  return empty("Chưa lưu câu nào. Gặp câu hay thì bấm “Lưu vào yêu thích” trong trang của câu đó.") +
    `<div class="bk-go"><a class="btn sm" href="/#today">Câu hôm nay</a><a class="btn sm" href="/bo-suu-tap">Bộ sưu tập</a><a class="btn sm" href="/chu-de">Chủ đề</a><a class="btn sm" href="/cum-dong-tu">Cụm động từ</a></div>`;
}
export const emptyList = () => empty("Danh sách này đang trống. Thêm câu bằng nút danh sách trên mỗi dòng ở Yêu thích, hoặc nút “Thêm vào danh sách” trong trang của một câu.");
