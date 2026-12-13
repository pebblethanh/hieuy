# HieuY

Từ điển câu nói tiếng Anh tự nhiên cho người Việt. Website tĩnh, không cần build, deploy thẳng lên Vercel.

## Cấu trúc

```
index.html                  khung trang, header, logo
favicon.svg                 logo
manifest.webmanifest        cho phép "Thêm vào màn hình chính" (PWA)
sw.js                       service worker, cho phép dùng offline
assets/styles.css           toàn bộ giao diện, kể cả giao diện tối (dark mode)
assets/app.js                điều hướng (#hash), tìm kiếm, sổ tay, ôn tập, chuyển trang, giao diện tối, hiệu ứng cuộn
assets/sync.js               cầu nối Supabase: đăng nhập Google, đồng bộ yêu thích/danh sách/câu của tôi
assets/supabase-config.js    điền URL + anon key của bạn vào đây để bật Supabase (để trống thì chạy như cũ)
data/phrases.json           nội dung: categories + entries (bạn sửa file này để thêm câu khi chưa dùng Supabase)
scripts/import-phrases.mjs  nạp data/phrases.json vào Supabase
vercel.json                 cache và header bảo mật
supabase/schema.sql         bảng và RLS cho Supabase
```

## Giao diện tối & cài vào máy

Có nút bật/tắt giao diện tối ở header (nhớ lựa chọn qua localStorage, mặc định theo hệ điều hành). Trang cũng khai báo `manifest.webmanifest` và một service worker (`sw.js`) nên có thể "Thêm vào màn hình chính" trên điện thoại và tiếp tục xem lại nội dung đã tải khi mất mạng.

## Chạy thử trên máy

Trang tải `data/phrases.json` bằng `fetch`, nên cần một web server (mở file trực tiếp sẽ không chạy):

```
python3 -m http.server 8000
# mở http://localhost:8000
```

## Deploy lên Vercel

Cách 1, qua GitHub:
1. Tạo repo mới, đẩy toàn bộ thư mục này lên.
2. Vào vercel.com → Add New → Project → chọn repo.
3. Framework Preset: **Other**. Build Command và Output Directory để trống. Bấm Deploy.

Cách 2, bằng CLI:
```
npm i -g vercel
vercel        # lần đầu, trả lời các câu hỏi
vercel --prod
```

## Thêm nội dung

Mỗi mục trong `data/phrases.json`:

```json
{
  "id": "congso-04", "c": "congso", "t": "c", "r": 2,
  "en": "Let me loop you in.",
  "vi": "Để tôi thêm bạn vào cuộc trao đổi.",
  "use": "Khi thêm ai đó vào email hoặc nhóm chat.",
  "ex": [["Let me loop you in on this thread.", "Để tôi thêm bạn vào chuỗi email này."]],
  "sim": ["I'll cc you.", "I'll add you."]
}
```

`t`: `c` cụm từ, `w` từ. `r`: 1 thân mật, 2 trung tính, 3 trang trọng. Thêm `"adv": 1` cho mục nâng cao, `"ipa"` cho từ đơn. Không đổi `id` sau khi phát hành, vì sổ tay của người dùng trỏ vào đó.

## Nối Supabase (tùy chọn)

Không làm gì cả, trang vẫn chạy như trước: đọc `data/phrases.json`, lưu sổ tay vào localStorage. Làm theo các bước dưới để nội dung có thể sửa không cần deploy lại, và để yêu thích/danh sách/câu của tôi đồng bộ qua nhiều máy bằng đăng nhập Google.

1. Tạo project mới tại supabase.com (miễn phí).
2. Vào **SQL Editor**, dán và chạy toàn bộ `supabase/schema.sql`.
3. Tạo Google OAuth client và bật provider trong Supabase — xem hướng dẫn chi tiết từng bước ở cuối mục này (phần "Đăng nhập Google: từng bước"). Đây là bước hay nhầm nhất, đặc biệt là ô "Authorized redirect URI" bên Google phải trỏ về Supabase chứ không phải về trang của bạn.
4. Lấy **Project URL** và **anon public key** ở **Settings → API**, điền vào `assets/supabase-config.js`:
   ```js
   window.HIEUY_SUPABASE = { url: "https://xxxx.supabase.co", anonKey: "ey..." };
   ```
5. Nạp dữ liệu từ `data/phrases.json` vào bảng `categories`/`entries` (dùng **service role key**, cũng ở Settings → API — khóa này không đưa vào `supabase-config.js`, chỉ dùng tạm trên máy bạn):
   ```
   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=ey... node scripts/import-phrases.mjs
   ```
   Chạy lại script này mỗi khi sửa `data/phrases.json`, nó upsert theo `id` nên chạy nhiều lần vẫn an toàn.
6. Mở lại trang: khi có `supabase-config.js` hợp lệ, trang tự đọc từ điển từ Supabase (vẫn rơi về `data/phrases.json` nếu Supabase lỗi hoặc rỗng), và nút "Đăng nhập Google" xuất hiện ở header. Đăng nhập lần đầu sẽ đẩy dữ liệu đang có trong localStorage lên Supabase; những lần sau, Supabase là nguồn dữ liệu chính.

Người chưa đăng nhập vẫn dùng localStorage như trước — không bắt buộc phải có tài khoản để dùng trang.

### Đăng nhập Google: từng bước

**A. Tạo OAuth client ở Google Cloud Console**

1. Vào console.cloud.google.com, tạo project mới (hoặc chọn project có sẵn).
2. Vào **APIs & Services → OAuth consent screen**. Chọn **External**, điền tên app (vd. "HieuY"), email hỗ trợ, email dev. Ở bước Scopes, giữ mặc định (`.../auth/userinfo.email`, `.../auth/userinfo.profile`). Nếu app chưa publish, thêm email Google của bạn vào **Test users** để đăng nhập thử được ngay.
3. Vào **APIs & Services → Credentials → Create Credentials → OAuth client ID**. Application type: **Web application**.
4. **Authorized JavaScript origins**: thêm domain trang của bạn, vd. `https://hieuy.vercel.app` và `http://localhost:8000` khi chạy thử.
5. **Authorized redirect URIs**: đây là chỗ hay nhầm — điền URL callback của **Supabase**, không phải domain của bạn:
   ```
   https://xxxx.supabase.co/auth/v1/callback
   ```
   (thay `xxxx` bằng project ref của bạn, xem ở Settings → API). Trang HieuY không có route `/auth/v1/callback` — URL này chỉ Google gọi về Supabase, Supabase xử lý xong rồi mới chuyển hướng về lại trang của bạn.
6. Lưu lại, bạn sẽ có **Client ID** và **Client secret**.

**B. Bật provider trong Supabase**

1. Vào **Authentication → Providers → Google**, bật lên, dán Client ID + Client secret vừa tạo.
2. Vào **Authentication → URL Configuration**: đặt **Site URL** là domain chính của bạn (vd. `https://hieuy.vercel.app`), và thêm cả domain đó lẫn `http://localhost:8000` vào **Redirect URLs** — đây mới là nơi bạn liệt kê domain trang mình (khác với Authorized redirect URI ở Google, vốn luôn là chính Supabase).
3. Lưu lại.

Xong bước A và B, cộng với `assets/supabase-config.js` đã điền (bước 4 ở trên), nút "Đăng nhập Google" trên header sẽ hoạt động. Lỗi `redirect_uri_mismatch` gần như luôn có nghĩa là bước A.5 đang trỏ sai (đang để domain trang thay vì URL callback của Supabase).
