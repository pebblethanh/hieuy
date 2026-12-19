/* Sổ tay: what you saved (favourites, your lists) and "Câu của tôi" (sentences you want to learn to
   say). A summary strip on top; chips pick the part; each saved phrase can be heard, added to a
   list or removed (with undo) right in its row. The HTML and the rules live in lib/book-views.js. */
import { store, onState, onAuth, currentUser, loadPhrases, renderInto, toast, ask, skippedDevice, adoptDevice } from "./core.js";
import { uuid, isEmpty } from "../lib/store.js";
import { dayStr } from "../lib/srs.js";
import { esc } from "../lib/text.js";
import { empty, paginate, pager, entryUrl } from "../lib/views.js";
import {
  overview, stateOf, sortItems, linkedEntry, dictMatches, copyText,
  summaryHtml, chipsHtml, listForm, headHtml, sortSelect, rowHtml, popHtml, mineHtml, liveHtml,
  MINE_FILTERS, emptyFav, emptyList,
} from "../lib/book-views.js";

const ss = {
  get: (k, d) => { try { return sessionStorage.getItem(k) || d; } catch { return d; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
};

export async function init() {
  const root = document.getElementById("book");
  let tab = ss.get("hieuy-book-tab", "fav");
  let sort = ss.get("hieuy-book-sort", "new");
  let mineFilter = "all";
  let page = 1;
  let lform = null;        // "new" or a list id being renamed
  let pop = null;          // the row whose list panel is open
  let formOpen = false, editing = null;
  let draft = null;        // what is typed in the "Câu của tôi" form, kept across repaints
  let picked = null;       // the dictionary entry the form's sentence is tied to

  const params = new URL(location.href).searchParams;
  if (params.get("add")) {
    tab = "mine"; formOpen = true; draft = { vi: params.get("add").slice(0, 140) };
    history.replaceState({}, "", "/so-tay");
  }

  let entries, byId, bySlug;
  try {
    ({ entries, byId } = await loadPhrases());
    bySlug = new Map(entries.map((p) => [p.slug, p]));
  } catch { root.innerHTML = empty("Không tải được từ điển. Kiểm tra kết nối mạng rồi tải lại trang."); return; }

  const sugCache = new Map();
  const suggest = (vi) => {
    if (!sugCache.has(vi)) sugCache.set(vi, dictMatches(entries, vi));
    return sugCache.get(vi);
  };

  function setTab(t) {
    tab = t; page = 1; pop = null; lform = null; formOpen = false; editing = null; draft = null; picked = null;
    ss.set("hieuy-book-tab", t);
    paint();
  }
  const curList = () => store.state.lists.find((l) => l.id === tab) || null;
  /** The phrases of the part on screen, saved order (oldest first). */
  const itemsOf = (s) => (tab === "fav" ? s.fav : curList()?.items || []).map((id) => byId.get(id)).filter(Boolean);

  function paint() {
    const s = store.state, today = dayStr();
    if (tab !== "fav" && tab !== "mine" && !curList()) tab = "fav";
    if (lform && lform !== "new" && !s.lists.some((l) => l.id === lform)) lform = null;
    let h = "";
    const guest = !currentUser();
    if (guest && !isEmpty(s)) h += '<p class="notice">Sổ tay này đang lưu trên máy này. <a href="/dang-nhap?next=%2Fso-tay">Đăng nhập</a> để giữ nó trên mọi máy và để ôn tập.</p>';
    const left = guest ? null : skippedDevice();
    if (left) h += `<p class="notice">Máy này còn ${left.fav + left.lists + left.mine + left.review} mục lưu khi chưa đăng nhập, chưa thuộc tài khoản này. <button type="button" class="linkish" data-adopt>Thêm vào tài khoản</button></p>`;
    if (!isEmpty(s)) h += summaryHtml({ ...overview(s, today, (id) => byId.has(id)), guest });
    const count = (ids) => ids.filter((id) => byId.has(id)).length;
    const tabs = [["fav", "Yêu thích", count(s.fav)]]
      .concat(s.lists.map((l) => [l.id, l.name, count(l.items)]))
      .concat([["mine", "Câu của tôi", s.mine.length]]);
    h += chipsHtml(tabs, tab, lform === "new" ? "new" : null);
    h += tab === "mine" ? mineView(s) : listView(s, today);
    renderInto(root, h);
  }

  function listView(s, today) {
    const list = curList();
    const all = itemsOf(s);
    const title = list ? list.name : "Yêu thích";
    const deck = list ? list.id : "fav";
    const tools = (all.length ? `<a class="btn sm pri" href="/on-tap?bo=${encodeURIComponent(deck)}">Ôn ${list ? "danh sách này" : "mục yêu thích"}</a>` +
      `<button type="button" class="btn sm" data-copy>Sao chép</button>` : "") +
      (list ? `<button type="button" class="btn sm" data-rename aria-expanded="${lform === list.id}">Đổi tên</button><button type="button" class="btn sm" data-dell="${esc(list.id)}">Xóa</button>` : "") +
      (all.length > 1 ? sortSelect(sort) : "");
    let h = headHtml({ title, n: all.length, tools });
    if (list && lform === list.id) h += listForm(list.id, list.name);
    if (!all.length) return h + (list ? emptyList() : emptyFav());
    const items = sortItems(all, sort, s.review, today);
    const pg = paginate(items.length, page);
    page = pg.cur;
    const lists = s.lists;
    h += `<ul class="bk-rows">${items.slice(pg.start, pg.end).map((p) =>
      rowHtml(p, currentUser() ? stateOf(s.review[p.id], today) : null, { where: title, pop: pop === p.id ? popHtml(p, lists) : null })).join("")}</ul>`;
    return h + pager(pg.cur, pg.pages);
  }

  function mineView(s) {
    const n = { all: s.mine.length, todo: 0, done: 0 };
    const info = new Map();
    s.mine.forEach((m) => {
      const linked = linkedEntry(m.link, bySlug);
      const has = !!(linked || m.en);
      n[has ? "done" : "todo"]++;
      info.set(m.id, { linked, has });
    });
    const tools = `<button type="button" class="btn sm pri" data-add aria-expanded="${formOpen}">${formOpen ? "Đóng" : "Ghi câu mới"}</button>` +
      (s.mine.length ? '<button type="button" class="btn sm" data-copy>Sao chép</button>' : "");
    let h = headHtml({ title: "Câu của tôi", n: s.mine.length, tools });
    if (s.mine.length) {
      h += `<div class="bk-mf" role="group" aria-label="Lọc câu của tôi">${MINE_FILTERS.map(([k, l]) =>
        `<button type="button" class="bk-mfb" data-mf="${k}" aria-pressed="${mineFilter === k}">${l} <span class="ct">${n[k]}</span></button>`).join("")}</div>`;
    }
    if (formOpen) h += mineForm(s);
    const shown = s.mine.filter((m) => mineFilter === "all" || (mineFilter === "done") === info.get(m.id).has);
    if (!s.mine.length) return h + empty("Chưa có câu nào. Ghi lại câu tiếng Việt bạn hay muốn nói; từ điển sẽ gợi ý cách nói nếu đã có.");
    if (!shown.length) return h + empty(mineFilter === "todo" ? "Câu nào cũng đã có tiếng Anh. Giỏi lắm!" : "Chưa có câu nào có tiếng Anh.", mineFilter === "todo" ? "happy" : "think");
    const pg = paginate(shown.length, page);
    page = pg.cur;
    h += `<div class="mines">${shown.slice(pg.start, pg.end).map((m) => {
      const { linked } = info.get(m.id);
      return mineHtml(m, { linked, sugg: linked || m.en ? [] : suggest(m.vi) });
    }).join("")}</div>`;
    return h + pager(pg.cur, pg.pages);
  }

  function mineForm(s) {
    const m = editing ? s.mine.find((x) => x.id === editing) || {} : {};
    const d = draft || { vi: m.vi || "", en: m.en || "", note: m.note || "", link: linkedEntry(m.link, bySlug) ? "" : m.link || "" };
    if (!draft) { draft = d; picked = editing ? linkedEntry(m.link, bySlug) : null; }
    return `<form class="form" id="addf">
      <label class="field full"><span>Câu tiếng Việt bạn hay nói</span><input class="inp" name="vi" maxlength="140" required autocomplete="off" value="${esc(d.vi || "")}"></label>
      <div class="full mine-live" data-live aria-live="polite">${liveHtml(picked ? [] : suggest(d.vi || ""), picked)}</div>
      <label class="field"><span>Câu tiếng Anh, nếu đã biết</span><input class="inp" name="en" maxlength="140" lang="en" autocomplete="off" value="${esc(d.en || "")}"></label>
      <label class="field"><span>Link video hoặc bài viết</span><input class="inp" name="link" type="url" maxlength="300" placeholder="https://" value="${esc(d.link || "")}"></label>
      <label class="field full"><span>Ghi chú</span><input class="inp" name="note" maxlength="200" placeholder="Nghe ở đâu, ai nói" value="${esc(d.note || "")}"></label>
      <div class="full" style="max-width:240px"><button type="submit" class="btn pri">${editing ? "Lưu thay đổi" : "Lưu vào sổ"}</button></div>
    </form>`;
  }

  /* ---------- typing in the form: keep a draft, suggest dictionary phrases ---------- */
  let liveFrame = 0;
  root.addEventListener("input", (e) => {
    const f = e.target.form;
    if (!f || f.id !== "addf") return;
    draft = { vi: f.elements.vi.value, en: f.elements.en.value, note: f.elements.note.value, link: f.elements.link.value };
    if (e.target.name !== "vi" || picked) return;
    cancelAnimationFrame(liveFrame);
    liveFrame = requestAnimationFrame(() => {
      const box = root.querySelector("[data-live]");
      if (box) box.innerHTML = liveHtml(suggest(f.elements.vi.value), null);
    });
  });

  /* ---------- clicks ---------- */
  function copy(rows) {
    const text = copyText(rows);
    const done = () => toast(`Đã sao chép ${rows.length} câu`);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text, done));
    else fallback(text, done);
  }
  function fallback(text, done) {
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
    document.body.append(t); t.select();
    try { document.execCommand("copy"); done(); } catch { toast("Không sao chép được"); }
    t.remove();
  }

  function remove(id) {
    const list = curList();
    const p = byId.get(id);
    const row = root.querySelector(`[data-row="${CSS.escape(id)}"]`);
    const next = row?.nextElementSibling?.dataset.row || row?.previousElementSibling?.dataset.row;
    if (pop === id) pop = null;
    if (list) store.apply({ t: "item-", l: list.id, e: id });
    else store.apply({ t: "fav-", e: id });
    const where = list ? `“${list.name}”` : "Yêu thích";
    toast(`Đã bỏ “${p ? p.en : ""}” khỏi ${where}`, {
      action: "Hoàn tác",
      onAction: () => {
        if (list) { if (store.state.lists.some((l) => l.id === list.id)) store.apply({ t: "item+", l: list.id, e: id }); }
        else store.apply({ t: "fav+", e: id });
      },
    });
    (root.querySelector(next ? `[data-row="${CSS.escape(next)}"] [data-rm]` : ".bk-head h2") || root).focus?.();
  }

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.adopt != null) { adoptDevice(); return toast("Đã thêm vào tài khoản"); }
    if (d.bt) return setTab(d.bt);
    if (d.newlist != null) { lform = lform === "new" ? null : "new"; paint(); root.querySelector("#bk-lname")?.focus(); return; }
    if (d.rename != null) { const l = curList(); lform = lform === l?.id ? null : l?.id || null; paint(); root.querySelector("#bk-lname")?.select(); return; }
    if (d.lcancel != null) { const was = lform; lform = null; paint(); root.querySelector(was === "new" ? "[data-newlist]" : "[data-rename]")?.focus(); return; }
    if (d.pg) {
      page = Number(d.pg); pop = null; paint();
      root.querySelector(`.pg [aria-current="page"]`)?.focus({ preventScroll: true });
      const head = root.querySelector(".bk-head");
      if (head) scrollTo({ top: head.getBoundingClientRect().top + scrollY - (document.querySelector(".site-h")?.offsetHeight || 0) - 12 });
      return;
    }
    if (d.pop) { pop = pop === d.pop ? null : d.pop; paint(); (root.querySelector(`[data-row="${CSS.escape(d.pop)}"] .bk-pop input`) || b).focus(); return; }
    if (d.rm) return remove(d.rm);
    if (d.copy != null) {
      if (tab === "mine") return copy(store.state.mine.map((m) => [m.vi, linkedEntry(m.link, bySlug)?.en || m.en]));
      return copy(sortItems(itemsOf(store.state), sort, store.state.review, dayStr()).map((p) => [p.en, p.vi]));
    }
    if (d.mf) { mineFilter = d.mf; page = 1; paint(); return; }
    if (d.dell) {
      const l = store.state.lists.find((x) => x.id === d.dell);
      if (!l || !(await ask({ title: `Xóa danh sách “${l.name}”?`, body: "Các câu trong đó vẫn còn trong từ điển và trong Yêu thích.", ok: "Xóa danh sách", danger: true }))) return;
      store.apply({ t: "list-", id: l.id });
      setTab("fav");
      toast("Đã xóa danh sách");
      return;
    }
    /* Câu của tôi */
    if (d.add != null) {
      formOpen = !formOpen; editing = null; draft = null; picked = null;
      paint();
      if (formOpen) root.querySelector("#addf [name=vi]").focus();
      return;
    }
    if (d.edit) {
      formOpen = true; editing = d.edit; draft = null; picked = null;
      paint();
      root.querySelector("#addf").scrollIntoView({ block: "nearest" });
      root.querySelector("#addf [name=en]").focus();
      return;
    }
    if (d.pick) {
      picked = byId.get(d.pick) || null;
      const f = root.querySelector("#addf");
      if (picked && f && !f.elements.en.value.trim()) { f.elements.en.value = picked.en.replace(/\[([^\]]+)\]/g, "$1"); draft = { ...draft, en: f.elements.en.value }; }
      root.querySelector("[data-live]").innerHTML = liveHtml([], picked);
      root.querySelector("[data-unpick]")?.focus();
      return;
    }
    if (d.unpick != null) {
      picked = null;
      const f = root.querySelector("#addf");
      root.querySelector("[data-live]").innerHTML = liveHtml(suggest(f.elements.vi.value), null);
      f.elements.vi.focus();
      return;
    }
    if (d.use) {
      const m = store.state.mine.find((x) => x.id === d.use), p = byId.get(d.e);
      if (!m || !p) return;
      store.apply({ t: "mine+", m: { ...m, en: p.en.replace(/\[([^\]]+)\]/g, "$1"), link: location.origin + entryUrl(p) } });
      toast("Đã nối với từ điển");
      root.querySelector(`[data-mine="${CSS.escape(m.id)}"] .en`)?.focus();
      return;
    }
    if (d.del) {
      const m = store.state.mine.find((x) => x.id === d.del);
      if (!m) return;
      store.apply({ t: "mine-", id: m.id });
      toast("Đã xóa câu", { action: "Hoàn tác", onAction: () => store.apply({ t: "mine+", m }) });
      root.querySelector("[data-add]")?.focus();
    }
  });

  root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.sort != null) { sort = t.value; page = 1; ss.set("hieuy-book-sort", sort); paint(); return; }
    if (t.dataset.tog) {
      const l = store.state.lists.find((x) => x.id === t.dataset.tog);
      if (!l) return;
      store.apply({ t: t.checked ? "item+" : "item-", l: l.id, e: t.dataset.e });
      toast(t.checked ? `Đã thêm vào “${l.name}”` : `Đã bỏ khỏi “${l.name}”`);
    }
  });

  const findList = (name) => store.state.lists.find((l) => l.name.trim().toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"));
  root.addEventListener("submit", (e) => {
    const f = e.target;
    e.preventDefault();
    if (f.dataset.lform) {
      const name = f.elements.nl.value.trim();
      if (!name) return f.elements.nl.focus();
      const same = findList(name);
      if (f.dataset.lform === "new") {
        if (same) { toast(`Đã có danh sách “${same.name}”`); lform = null; return setTab(same.id); }
        const id = uuid();
        store.apply({ t: "list+", id, name });
        lform = null;
        toast(`Đã tạo “${name}”`);
        return setTab(id);
      }
      if (same && same.id !== f.dataset.lform) { toast(`Đã có danh sách “${same.name}”`); return f.elements.nl.select(); }
      store.apply({ t: "list+", id: f.dataset.lform, name });
      lform = null;
      toast("Đã đổi tên");
      paint();
      root.querySelector("[data-rename]")?.focus();
      return;
    }
    if (f.dataset.newl) {
      const name = f.elements.nl.value.trim();
      if (!name) return f.elements.nl.focus();
      const same = findList(name);
      const id = same ? same.id : uuid();
      if (!same) store.apply({ t: "list+", id, name });
      store.apply({ t: "item+", l: id, e: f.dataset.newl });
      toast(same ? `Đã thêm vào “${same.name}”` : `Đã tạo “${name}” và thêm câu này`);
      root.querySelector(`[data-tog="${CSS.escape(id)}"]`)?.focus();
      return;
    }
    if (f.id === "addf") {
      const el = f.elements;
      const vi = el.vi.value.trim();
      if (!vi) return el.vi.focus();
      const link = el.link.value.trim();
      const old = editing && store.state.mine.find((m) => m.id === editing);
      store.apply({ t: "mine+", m: {
        id: old ? old.id : uuid(), vi, en: el.en.value.trim(), note: el.note.value.trim(),
        link: /^https?:\/\//i.test(link) ? link : picked ? location.origin + entryUrl(picked) : "",
        at: old ? old.at : Date.now(),
      } });
      toast(old ? "Đã lưu thay đổi" : "Đã ghi vào sổ");
      formOpen = false; editing = null; draft = null; picked = null;
      paint();
      root.querySelector("[data-add]")?.focus();
    }
  });

  // Esc closes the open list panel or the list-name form.
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (pop) { const id = pop; pop = null; paint(); root.querySelector(`[data-pop="${CSS.escape(id)}"]`)?.focus(); e.preventDefault(); }
    else if (lform) { const was = lform; lform = null; paint(); root.querySelector(was === "new" ? "[data-newlist]" : "[data-rename]")?.focus(); e.preventDefault(); }
  });

  paint();
  onState(paint);
  onAuth(paint);
}
