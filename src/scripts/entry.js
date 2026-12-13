/* Entry page: save to favourites, add to lists. Updates in place, so focus never jumps. */
import { store, onState, toast, renderInto } from "./core.js";
import { uuid } from "../lib/store.js";
import { esc } from "../lib/text.js";

export function init() {
  const art = document.querySelector(".entry");
  const id = art.dataset.id;
  const favBtn = art.querySelector("[data-fav]");
  const sheetBtn = art.querySelector("[data-sheet]");
  const sheet = document.getElementById("sheet");
  try { sessionStorage.setItem("hieuy-hw", id); } catch { /* ignore */ }

  function paint(s) {
    const fav = s.fav.includes(id);
    favBtn.setAttribute("aria-pressed", String(fav));
    favBtn.querySelector("span").textContent = fav ? "Đã lưu" : "Lưu vào yêu thích";
    if (!sheet.hidden) paintSheet(s);
  }
  function paintSheet(s) {
    renderInto(sheet,
      s.lists.map((l) => `<label><input type="checkbox" data-tog="${esc(l.id)}"${l.items.includes(id) ? " checked" : ""}> ${esc(l.name)}</label>`).join("") +
      `<form class="newl" data-newl><input class="inp" name="nl" maxlength="30" placeholder="Danh sách mới" aria-label="Tên danh sách mới" required><button type="submit" class="btn" style="width:auto">Tạo</button></form>`);
  }

  favBtn.addEventListener("click", () => {
    const on = store.state.fav.includes(id);
    store.apply({ t: on ? "fav-" : "fav+", e: id });
    toast(on ? "Đã bỏ khỏi yêu thích" : "Đã lưu vào yêu thích");
  });
  sheetBtn.addEventListener("click", () => {
    sheet.hidden = !sheet.hidden;
    sheetBtn.setAttribute("aria-expanded", String(!sheet.hidden));
    if (!sheet.hidden) {
      paintSheet(store.state);
      (sheet.querySelector("input[type=checkbox]") || sheet.querySelector("input"))?.focus();
    }
  });
  sheet.addEventListener("change", (e) => {
    const t = e.target;
    if (!t.dataset.tog) return;
    const l = store.state.lists.find((x) => x.id === t.dataset.tog);
    if (!l) return;
    store.apply({ t: t.checked ? "item+" : "item-", l: l.id, e: id });
    if (t.checked) toast(`Đã thêm vào “${l.name}”`);
  });
  sheet.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = e.target.elements.nl;
    const name = inp.value.trim();
    if (!name) return inp.focus();
    const existing = store.state.lists.find((l) => l.name.trim().toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"));
    const lid = existing ? existing.id : uuid();
    if (!existing) store.apply({ t: "list+", id: lid, name });
    store.apply({ t: "item+", l: lid, e: id });
    toast(existing ? `Đã thêm vào “${existing.name}”` : `Đã tạo “${name}”`);
    sheet.querySelector(`[data-tog="${CSS.escape(lid)}"]`)?.focus();
  });

  paint(store.state);
  onState(paint);
}
