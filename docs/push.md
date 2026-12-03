# Nhắc nhở khi đã đóng STAYON (Web Push)

Bình thường nhắc nhở chỉ hiện khi tab STAYON **đang mở**. Bật Web Push thì máy hiện **thông báo của hệ điều hành**
cả khi đã đóng tab, kể cả trên iPhone đã **thêm STAYON vào Màn hình chính**.

Cách chạy:

```
Supabase (pg_cron, mỗi phút) ──POST + mật khẩu──▶ /api/push/send trên Vercel ──▶ dịch vụ push của Google / Apple / Mozilla ──▶ thiết bị
```

Tất cả **miễn phí**: `pg_cron`, `pg_net`, Vault có trong gói Supabase Free. Cron của Vercel gói Hobby chỉ chạy
1 lần/ngày nên không dùng được.

Bạn chỉ phải làm **một lần**, theo thứ tự dưới đây.

> Chữ trên giao diện có thể khác chút tùy ngôn ngữ của Vercel / Supabase.

## 1. Tạo khóa VAPID

Khóa VAPID cho dịch vụ push biết thông báo đến từ STAYON. Mở terminal trong VS Code (thư mục dự án) và chạy:

```bash
npx web-push generate-vapid-keys
```

Kết quả có 2 dòng:
- **Public Key**: khóa công khai, được phép nằm trong trình duyệt.
- **Private Key**: khóa bí mật, **không** gửi cho ai, **không** đưa vào code.

## 2. Lấy Supabase secret key

Máy chủ cần đọc nhắc nhở của người dùng lúc họ không mở web, nên cần **secret key** (bỏ qua RLS).

1. Supabase → project STAYON → **Project Settings** → **API Keys**.
2. Phần **Secret keys**: bấm **Add new secret key** (hoặc dùng key có sẵn), đặt tên `stayon-push`.
3. Bấm biểu tượng con mắt để xem và copy (bắt đầu bằng `sb_secret_`).

Key này **chỉ** dùng ở máy chủ. Không bao giờ đặt nó vào biến có chữ `NEXT_PUBLIC_`.
Lộ thì vào lại trang trên, xóa key đó rồi tạo key mới.

## 3. Tạo mật khẩu cho cron

Một chuỗi ngẫu nhiên dài để chỉ Supabase gọi được `/api/push/send`. Tạo bằng lệnh:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Thêm biến môi trường

Có 4 biến bắt buộc, 1 biến tùy chọn:

| Biến | Giá trị |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key ở bước 1 |
| `VAPID_PRIVATE_KEY` | Private Key ở bước 1 |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` ở bước 2 |
| `CRON_SECRET` | chuỗi ở bước 3 |
| `VAPID_SUBJECT` (tùy chọn) | `mailto:<email của bạn>`, bỏ trống thì dùng địa chỉ web STAYON |

**Trên Vercel** (bắt buộc, vì cron gọi bản Vercel):
1. Vercel → project **stayon** → **Settings** → **Environment Variables**.
2. Thêm từng biến ở bảng trên, tick **Production** và **Preview**.
3. Vào **Deployments**, bấm **⋯** ở bản mới nhất → **Redeploy**, để bản đang chạy đọc được biến mới.

**Trên máy bạn** (để thử bật/tắt trên localhost): mở `.env.local`, thêm 4 dòng như bảng, lưu file rồi
tắt (`Ctrl + C`) và chạy lại `npm run dev`.

## 5. Chạy migration

Supabase → **SQL Editor** → **New query** → dán toàn bộ file
`supabase/migrations/20261203150000_create_push.sql` → **Run**.

Migration tạo 2 bảng (`push_subscriptions`, `push_deliveries`), bật `pg_cron` + `pg_net` và hẹn lịch chạy mỗi phút.
Lịch chưa gọi gì cho tới khi có bước 6 và có người bật thông báo.

## 6. Cho cron biết địa chỉ và mật khẩu (Vault)

Vẫn ở **SQL Editor**, chạy (thay `<CRON_SECRET>` bằng chuỗi ở bước 3, giữ dấu nháy đơn):

```sql
select vault.create_secret('https://stayon-vert.vercel.app/api/push/send', 'stayon_push_send_url');
select vault.create_secret('<CRON_SECRET>', 'stayon_cron_secret');
```

Hai giá trị nằm trong **Vault** (mã hóa) của Supabase, **không** nằm trong repo.
Đổi mật khẩu sau này: **Project Settings → Vault**, sửa `stayon_cron_secret`, và sửa `CRON_SECRET` trên Vercel cho khớp.

## 7. Bật trên thiết bị

**Máy tính (Chrome / Edge / Firefox):** mở STAYON → **Cài đặt** → khung **Thông báo** →
**Bật nhắc nhở khi đã đóng STAYON** → **Cho phép**.

**iPhone / iPad (iOS 16.4 trở lên):**
1. Mở STAYON bằng **Safari** → nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**.
2. Mở STAYON từ biểu tượng mới trên Màn hình chính.
3. **Cài đặt** → **Thông báo** → **Bật** → **Cho phép**.

**Android (Chrome):** giống máy tính.

Mỗi thiết bị bật riêng. Bấm **Tắt trên thiết bị này** (hoặc **Đăng xuất**) để thôi nhận.

## Kiểm tra

1. Tạo một lịch hoặc việc có **nhắc trước** khoảng 2–3 phút nữa.
2. Đóng hết tab STAYON (trên điện thoại: thoát app).
3. Đến giờ (trễ tối đa ~1 phút), máy hiện thông báo. Bấm vào thì mở đúng trang.

Xem lịch cron đã chạy chưa (SQL Editor):

```sql
select status, return_message, start_time
from cron.job_run_details
where jobid = (select jobid from cron.job where jobname = 'stayon-push-send')
order by start_time desc
limit 5;

-- Kết quả Vercel trả về (200 = ổn, 401 = sai mật khẩu, 503 = thiếu biến môi trường):
select status_code, content, created from net._http_response order by created desc limit 5;
```

## Lỗi hay gặp

| Hiện tượng | Cách sửa |
|---|---|
| Cài đặt ghi "chưa được cấu hình (thiếu khóa VAPID)" | Thiếu `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. Thêm rồi **Redeploy** (Vercel) hoặc chạy lại `npm run dev` (localhost). |
| `net._http_response` báo **401** | `CRON_SECRET` trên Vercel và `stayon_cron_secret` trong Vault không khớp. |
| `net._http_response` báo **503** | Vercel thiếu biến ở bước 4. Thêm rồi **Redeploy**. |
| Không có dòng nào trong `net._http_response` | Chưa làm bước 6, hoặc chưa thiết bị nào bật thông báo. |
| iPhone không có nút **Bật** | Phải mở STAYON từ **Màn hình chính**, không phải từ Safari. Cần iOS 16.4+. |
| Bật rồi nhưng không thấy thông báo | Kiểm tra máy không ở chế độ **Không làm phiền / Tập trung**, và thông báo của trình duyệt được bật trong cài đặt hệ điều hành. |
| Máy tính: đóng hẳn Chrome thì không nhận | Đúng như thiết kế của trình duyệt: Chrome phải đang chạy (không cần mở tab STAYON). |

## Ghi chú

- Nhắc có thể **trễ tới ~1 phút** (cron chạy mỗi phút). Nhắc trễ hơn 10 phút (máy chủ lỗi) thì bỏ qua, không gửi muộn.
- Khi tab STAYON đang mở, thông báo push và thông báo trong trang dùng chung `tag`, nên chỉ hiện 1 cái.
- Thiết bị đã gỡ / hết hạn thì máy chủ tự xóa.
- Bấm **Đăng xuất** thì **máy đó** tự thôi nhận thông báo (các máy khác của bạn vẫn nhận).
  Đăng nhập lại thì vào **Cài đặt → Thông báo** bật lại nếu muốn.
- Dùng chung trình duyệt với người khác: người **bật sau cùng** trên trình duyệt đó sẽ nhận thông báo.
