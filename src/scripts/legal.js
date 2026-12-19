/* Privacy page: account deletion for the signed-in user. */
import { onAuth, deleteAccount, toast, ask } from "./core.js";

export function init() {
  const area = document.getElementById("delete-area");
  if (!area) return;
  onAuth((user) => {
    area.innerHTML = user
      ? `<button type="button" class="btn danger" data-delete-account>Xóa tài khoản của tôi</button>`
      : '<p class="hint">Đăng nhập để xóa tài khoản của bạn.</p>';
  });
  area.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-delete-account]");
    if (!b) return;
    if (!(await ask({ title: "Xóa vĩnh viễn tài khoản?", body: "Tài khoản HieuRoi, toàn bộ sổ tay và tiến độ ôn tập sẽ bị xóa. Không khôi phục được.", ok: "Xóa tài khoản", danger: true }))) return;
    b.disabled = true;
    b.textContent = "Đang xóa…";
    if (await deleteAccount()) {
      toast("Đã xóa tài khoản");
      setTimeout(() => location.assign("/"), 1200);
    } else {
      b.disabled = false;
      b.textContent = "Xóa tài khoản của tôi";
    }
  });
}
