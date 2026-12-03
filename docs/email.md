# Gửi email của STAYON qua Gmail (miễn phí)

STAYON gửi 2 loại email qua **Supabase Auth**:
- thư **xác nhận đăng ký**,
- thư **đặt lại mật khẩu**.

Dịch vụ mail có sẵn của Supabase (gói Free) **chỉ gửi tới email thành viên project**, khoảng 2 thư mỗi giờ,
và **không cho sửa mẫu thư**. Nối **Gmail SMTP** thì mọi người dùng nhận được thư (khoảng 500 thư mỗi ngày),
và bạn dùng được mẫu thư tiếng Việt trong repo.

> Chữ trên giao diện có thể khác chút tùy ngôn ngữ của tài khoản Google / Supabase.

## 1. Bật Xác minh 2 bước cho tài khoản Google

Google chỉ cho tạo **mật khẩu ứng dụng** khi tài khoản đã bật xác minh 2 bước.

1. Mở https://myaccount.google.com → **Bảo mật** → **Xác minh 2 bước**.
2. Bấm **Bật xác thực hai bước** và làm theo (xác nhận bằng điện thoại).

> Nên dùng **một Gmail riêng cho STAYON** để thư không gửi từ email cá nhân.

## 2. Tạo mật khẩu ứng dụng

1. Mở https://myaccount.google.com/apppasswords (cùng tài khoản Google).
2. **Tên ứng dụng**: `STAYON` → **Tạo**.
3. Copy mật khẩu **16 chữ cái** trong khung vàng. Google chỉ hiện nó **một lần**.

**Không** gửi mật khẩu này cho ai, **không** lưu vào code hay `.env`. Lộ thì vào lại trang trên, xóa nó đi rồi tạo cái mới.

## 3. Điền vào Supabase

Supabase → project → **Authentication** → **Emails** → tab **SMTP Settings** → bật **Enable custom SMTP**:

| Ô | Giá trị |
|---|---|
| Sender email | Địa chỉ Gmail ở bước 2 |
| Sender name | `STAYON` |
| Host | `smtp.gmail.com` |
| Port number | `465` |
| Username | Địa chỉ Gmail đó |
| Password | Mật khẩu ứng dụng 16 chữ cái |

Bấm **Save**. Có thể chỉnh số thư tối đa mỗi giờ ở **Authentication → Rate Limits**.
Mặc định là 30 thư mỗi giờ, đủ cho dự án cá nhân.

## 4. Dán mẫu thư tiếng Việt

> Làm bước này **sau khi** code có trang `/auth/confirm` đã được deploy lên Vercel. Link trong mẫu mới trỏ tới trang đó.

Supabase → **Authentication** → **Emails** → tab **Templates**:

| Mẫu trong Supabase | Subject (tiêu đề) | Nội dung (Body / Source) |
|---|---|---|
| **Confirm sign up** | `Xác nhận tài khoản STAYON của bạn` | [`supabase/templates/confirm-signup.html`](../supabase/templates/confirm-signup.html) |
| **Reset password** | `Đặt lại mật khẩu STAYON` | [`supabase/templates/reset-password.html`](../supabase/templates/reset-password.html) |

Dán **toàn bộ** nội dung file, kể cả dòng chú thích `<!-- … -->` ở đầu (không hiện trong thư), rồi bấm **Save** cho từng mẫu.

**Vì sao link mở được trên mọi máy?**
- Mẫu gốc dùng `{{ .ConfirmationURL }}` (kiểu PKCE): link chỉ dùng được trên **đúng trình duyệt** đã bấm gửi.
  Bấm "Quên mật khẩu" trên Chrome máy tính rồi mở thư bằng Safari iPhone là hỏng.
- Mẫu của STAYON dùng `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=…`.
  Trang `/auth/confirm` hỏi Supabase xem mã có đúng không, nên **máy nào, trình duyệt nào cũng mở được**.
  `{{ .SiteURL }}` là **Site URL** trong Authentication → URL Configuration (`https://stayon-vert.vercel.app`).

## 5. Thử

1. **Quên mật khẩu**: mở https://stayon-vert.vercel.app/forgot-password, nhập email của bạn.
   - Thư phải đến từ **STAYON**, bằng tiếng Việt.
   - Mở link **trên điện thoại** → vào được trang đặt mật khẩu mới.
2. **Đăng ký** bằng một **email khác** (vd. email phụ) → nhận thư "Xác nhận tài khoản STAYON" → bấm nút → vào Tổng quan.

## 6. Gặp lỗi thì làm gì

| Bạn thấy | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Thư vẫn gửi từ "Supabase Auth" | Chưa bật **Enable custom SMTP** hoặc chưa **Save** | Làm lại bước 3. |
| Không có thư nào | Sai mật khẩu ứng dụng, hoặc Username khác Sender email | Tạo mật khẩu ứng dụng mới, dán lại, kiểm tra cả 2 ô email. |
| Thư nằm trong Spam | Gmail cá nhân gửi hàng loạt dễ bị nghi | Bấm "Không phải thư rác". Nên dùng Gmail riêng cho STAYON. |
| Bấm link → trang đăng nhập báo "Link … đã hết hạn" | Link đã dùng rồi, hoặc quá lâu | Yêu cầu thư mới. Mỗi link chỉ dùng một lần. |
| Bấm link → trang 404 | Đã dán mẫu mới nhưng bản deploy chưa có `/auth/confirm` | Chờ deploy xong (sau khi merge Task 8.2), rồi yêu cầu thư mới. |
| Báo "Đã gửi quá nhiều email" | Chạm giới hạn mỗi giờ | Chờ, hoặc tăng ở Authentication → Rate Limits. |
