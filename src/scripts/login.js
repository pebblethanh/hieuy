/* Đăng nhập: explains what an account is for, starts Google sign-in, and afterwards sends the
   visitor back to the page they came from (?next=, kept across the Google round trip). */
import { onAuth, signIn, store, onState, hoiHtml } from "./core.js";
import { esc } from "../lib/text.js";

const NEXT_KEY = "hieuy-next";
const safe = (p) => (typeof p === "string" && /^\/(?!\/)/.test(p) && !p.startsWith("/dang-nhap") ? p : "");

export function init() {
  const card = document.getElementById("login-card");
  const next = safe(new URL(location.href).searchParams.get("next") || "");
  let user = null;

  function paint() {
    if (!user) {
      card.innerHTML = `${hoiHtml("wave")}
        <p class="eyebrow">Chỉ một bước</p>
        <button type="button" class="btn pri" data-google>Tiếp tục với Google</button>
        <p class="hint">Cần tài khoản để ôn tập. Nếu máy này có câu đã lưu khi chưa đăng nhập, HieuRoi sẽ hỏi bạn có muốn thêm vào tài khoản không.</p>
        <div class="or"><span>hoặc</span></div>
        <a class="btn" href="${esc(next || "/tu-dien")}">Dùng tiếp, không cần đăng nhập</a>`;
      return;
    }
    const md = user.user_metadata || {};
    const name = md.full_name || md.name || user.email || "bạn";
    const status = store.pending ? `Đang chờ đồng bộ ${store.pending} thay đổi` : store.synced ? "Sổ tay đã đồng bộ" : "Đang đồng bộ…";
    card.innerHTML = `${hoiHtml("happy")}
      <p class="eyebrow">Đã đăng nhập</p>
      <p class="who">Chào <b>${esc(name)}</b>${user.email ? `<small>${esc(user.email)}</small>` : ""}</p>
      <p class="hint">${status}</p>
      <a class="btn pri" href="${esc(next || "/so-tay")}">${next ? "Quay lại trang trước" : "Mở sổ tay"}</a>
      <button type="button" class="btn" data-signout>Đăng xuất</button>`;
  }

  card.addEventListener("click", (e) => {
    if (!e.target.closest("[data-google]")) return;
    try { sessionStorage.setItem(NEXT_KEY, next); } catch { /* ignore */ }
    signIn();
  });

  onAuth((u) => {
    user = u;
    let pending = null;
    try { pending = sessionStorage.getItem(NEXT_KEY); sessionStorage.removeItem(NEXT_KEY); } catch { /* ignore */ }
    // Back from Google: go where the visitor was headed.
    if (u && pending !== null) { location.replace(safe(pending) || "/so-tay"); return; }
    paint();
  });
  onState(() => { if (user) paint(); });
}
