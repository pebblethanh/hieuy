/* Sổ tay: favourites, the visitor's lists, and "Câu của tôi" (phrases they want to learn to say). */
import { store, onState, onAuth, currentUser, loadPhrases, renderInto, markSaved, toast, ask } from "./core.js";
import { uuid, isEmpty } from "../lib/store.js";
import { esc } from "../lib/text.js";
import { row, empty, paginate, pager } from "../lib/views.js";

export async function init() {
  const root = document.getElementById("book");
  let tab = sessionStorage.getItem("hieuy-book-tab") || "fav";
  let formOpen = false, editing = null, prefill = "", page = 1;
  let byId = new Map();

  const params = new URL(location.href).searchParams;
  if (params.get("add")) {
    tab = "mine"; formOpen = true; prefill = params.get("add").slice(0, 140);
    history.replaceState({}, "", "/so-tay");
  }

  try { ({ byId } = await loadPhrases()); }
  catch { root.innerHTML = empty("Không tải được từ điển. Kiểm tra kết nối mạng rồi tải lại trang."); return; }

  function setTab(t) { tab = t; page = 1; formOpen = false; editing = null; try { sessionStorage.setItem("hieuy-book-tab", t); } catch { /* ignore */ } paint(); }

  function paint() {
    const s = store.state;
    if (tab !== "fav" && tab !== "mine" && !s.lists.some((l) => l.id === tab)) tab = "fav";
    const tabs = [["fav", `Yêu thích · ${s.fav.length}`]]
      .concat(s.lists.map((l) => [l.id, `${l.name} · ${l.items.length}`]))
      .concat([["mine", `Câu của tôi · ${s.mine.length}`]]);
    let h = "";
    if (!currentUser() && !isEmpty(s)) h += '<p class="notice">Sổ tay này đang lưu trên máy này. <a href="/dang-nhap?next=%2Fso-tay">Đăng nhập</a> để giữ nó trên mọi máy.</p>';
    h += `<div class="tabs" role="group" aria-label="Chọn phần sổ tay">${tabs.map(([k, label]) => `<button type="button" class="tab" data-bt="${esc(k)}" aria-pressed="${tab === k}">${esc(label)}</button>`).join("")}</div>`;

    if (tab === "mine") {
      h += `<div style="margin-top:18px;max-width:280px"><button type="button" class="btn pri" data-add aria-expanded="${formOpen}">${formOpen ? "Đóng" : "Ghi câu mới"}</button></div>`;
      if (formOpen) {
        const m = editing ? s.mine.find((x) => x.id === editing) || {} : { vi: prefill };
        h += `<form class="form" id="addf">
          <label class="field full"><span>Câu tiếng Việt bạn hay nói</span><input class="inp" name="vi" maxlength="140" required value="${esc(m.vi || "")}"></label>
          <label class="field"><span>Câu tiếng Anh, nếu đã biết</span><input class="inp" name="en" maxlength="140" lang="en" value="${esc(m.en || "")}"></label>
          <label class="field"><span>Link video hoặc bài viết</span><input class="inp" name="link" type="url" maxlength="300" placeholder="https://" value="${esc(m.link || "")}"></label>
          <label class="field full"><span>Ghi chú</span><input class="inp" name="note" maxlength="200" placeholder="Nghe ở đâu, ai nói" value="${esc(m.note || "")}"></label>
          <div class="full" style="max-width:240px"><button type="submit" class="btn pri">${editing ? "Lưu thay đổi" : "Lưu vào sổ"}</button></div>
        </form>`;
      }
      const pg = paginate(s.mine.length, page);
      page = pg.cur;
      h += s.mine.length
        ? '<div style="margin-top:8px">' + s.mine.slice(pg.start, pg.end).map((m) => `<div class="mine" data-reveal>
            <div class="vi">${esc(m.vi)}</div>
            <div class="acts"><button type="button" class="del" data-edit="${esc(m.id)}" aria-label="Sửa: ${esc(m.vi)}">Sửa</button><button type="button" class="del" data-del="${esc(m.id)}" aria-label="Xóa: ${esc(m.vi)}">Xóa</button></div>
            ${m.en ? `<div class="en" lang="en">${esc(m.en)}</div>` : '<div class="wait">Chưa có câu tiếng Anh</div>'}
            ${m.note ? `<div class="nt">${esc(m.note)}</div>` : ""}
            ${/^https?:\/\//i.test(m.link || "") ? `<div class="nt"><a href="${esc(m.link)}" target="_blank" rel="noopener noreferrer nofollow">${esc(m.link)}</a></div>` : ""}
          </div>`).join("") + "</div>" + pager(pg.cur, pg.pages)
        : empty("Chưa có câu nào. Ghi lại câu tiếng Việt bạn hay muốn nói, rồi điền cách nói tiếng Anh khi tìm ra.");
    } else {
      const list = tab === "fav" ? null : s.lists.find((l) => l.id === tab);
      const items = (list ? list.items : s.fav).map((id) => byId.get(id)).filter(Boolean);
      const pg = paginate(items.length, page);
      page = pg.cur;
      h += items.length
        ? `<div class="rows" style="margin-top:8px;border-top:0">${items.slice(pg.start, pg.end).map((p) => row(p)).join("")}</div>${pager(pg.cur, pg.pages)}`
        : empty(tab === "fav" ? "Chưa lưu mục nào. Mở một câu và bấm “Lưu vào yêu thích”." : "Danh sách này đang trống. Mở một câu và bấm “Thêm vào danh sách”.");
      if (list) h += `<div style="margin-top:20px"><button type="button" class="del" data-dell="${esc(list.id)}">Xóa danh sách “${esc(list.name)}”</button></div>`;
    }
    renderInto(root, h);
    markSaved(root);
  }

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.bt) return setTab(d.bt);
    if (d.pg) {
      page = Number(d.pg); paint();
      root.querySelector(`.pg [aria-current="page"]`)?.focus({ preventScroll: true });
      // Show the new page from its top, below the sticky header.
      const tabs = root.querySelector(".tabs");
      if (tabs) scrollTo({ top: tabs.getBoundingClientRect().top + scrollY - (document.querySelector(".site-h")?.offsetHeight || 0) - 12 });
      return;
    }
    if (d.add != null) {
      formOpen = !formOpen; editing = null; prefill = "";
      paint();
      if (formOpen) root.querySelector("#addf [name=vi]").focus();
      return;
    }
    if (d.edit) {
      formOpen = true; editing = d.edit;
      paint();
      root.querySelector("#addf [name=en]").focus();
      return;
    }
    if (d.del) {
      store.apply({ t: "mine-", id: d.del });
      toast("Đã xóa");
      root.querySelector("[data-add]")?.focus();
      return;
    }
    if (d.dell) {
      const l = store.state.lists.find((x) => x.id === d.dell);
      if (!l || !(await ask({ title: `Xóa danh sách “${l.name}”?`, body: "Các câu trong đó vẫn còn trong từ điển.", ok: "Xóa danh sách", danger: true }))) return;
      store.apply({ t: "list-", id: l.id });
      setTab("fav");
      toast("Đã xóa danh sách");
    }
  });
  root.addEventListener("submit", (e) => {
    if (e.target.id !== "addf") return;
    e.preventDefault();
    const f = e.target.elements;
    const vi = f.vi.value.trim();
    if (!vi) return f.vi.focus();
    const link = f.link.value.trim();
    const old = editing && store.state.mine.find((m) => m.id === editing);
    store.apply({ t: "mine+", m: {
      id: old ? old.id : uuid(), vi, en: f.en.value.trim(), note: f.note.value.trim(),
      link: /^https?:\/\//i.test(link) ? link : "", at: old ? old.at : Date.now(),
    } });
    toast(old ? "Đã lưu thay đổi" : "Đã ghi vào sổ");
    formOpen = false; editing = null; prefill = "";
    paint();
    root.querySelector("[data-add]")?.focus();
  });

  paint();
  onState(paint);
  onAuth(paint);
}
