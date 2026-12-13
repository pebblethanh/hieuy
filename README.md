# HieuY

Từ điển câu nói tiếng Anh tự nhiên cho người Việt. Tra bằng tiếng Việt, kể cả không dấu — mỗi mục có nghĩa, lúc dùng, ví dụ thật, phát âm và cách nói tương tự.

Ngoài tra cứu, HieuY còn có:

- **Sổ tay** — lưu mục yêu thích, gom vào danh sách tự đặt tên, ghi lại câu tiếng Việt bạn muốn tìm cách nói.
- **Ôn tập** — thẻ ghi nhớ (flashcard) lật từ nghĩa sang câu tiếng Anh.
- **Đăng nhập Google** — đồng bộ sổ tay qua nhiều máy.
- **Giao diện tối**, và cài được vào máy như một app (PWA, dùng tiếp được khi mất mạng).

Website tĩnh, không cần build, deploy thẳng lên Vercel.

## Cấu trúc

```
index.html                  khung trang, header, logo
favicon.svg                 logo
manifest.webmanifest        cho "Thêm vào màn hình chính" (PWA)
sw.js                       service worker, dùng offline được
assets/styles.css           toàn bộ giao diện, kể cả giao diện tối
assets/app.js               điều hướng (#hash), tìm kiếm, sổ tay, ôn tập, hiệu ứng cuộn
assets/sync.js              cầu nối Supabase: đăng nhập Google, đồng bộ sổ tay
assets/supabase-config.js   cấu hình kết nối Supabase
data/phrases.json           nội dung gốc: categories + entries
scripts/import-phrases.mjs  nạp data/phrases.json vào Supabase
supabase/schema.sql         bảng và RLS trên Supabase
vercel.json                 cache và header bảo mật
```

## Chạy thử trên máy

Trang tải dữ liệu bằng `fetch`, nên cần một web server (mở file trực tiếp sẽ không chạy):

```
python3 -m http.server 8000
# mở http://localhost:8000
```

## Deploy lên Vercel

Cách 1, qua GitHub:
1. Đẩy repo này lên GitHub.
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

Sau khi sửa `data/phrases.json`, chạy lại `scripts/import-phrases.mjs` để nạp vào Supabase.
