# Ra mắt STAYON (chỉ dùng gói miễn phí)

Checklist để mời người khác dùng STAYON ở `https://stayon-vert.vercel.app`. Làm **theo thứ tự**, mỗi bước có cách kiểm
tra. Tất cả đều **0 đồng**: Vercel Hobby, Supabase Free, Gmail, GitHub. Không cần Chrome Web Store.

Thời gian: khoảng **1–1,5 giờ** nếu làm một lèo.

> Trong web: **Cài đặt → Kiểm tra hệ thống** tự kiểm bước 1 và một phần bước 3. Mở mục đó trước, làm đến khi không còn
> "✕ Cần sửa", rồi làm các mục "Tự kiểm tay".

## Mục lục

1. [Chạy đủ migration](#1-chạy-đủ-migration)
2. [Gửi email qua Gmail](#2-gửi-email-qua-gmail)
3. [Thông báo đẩy](#3-thông-báo-đẩy)
4. [URL đăng nhập](#4-url-đăng-nhập)
5. [Thử trên điện thoại](#5-thử-trên-điện-thoại)
6. [Tiện ích chặn web (miễn phí)](#6-tiện-ích-chặn-web-miễn-phí)
7. [Mời người dùng](#7-mời-người-dùng)
8. [Giới hạn của gói miễn phí](#8-giới-hạn-của-gói-miễn-phí)

## 1. Chạy đủ migration

Database thiếu bảng / cột thì trang liên quan sẽ lỗi (như trang Tổng quan hôm 07/12).

1. Mở web thật → **Cài đặt** → kéo xuống **Kiểm tra hệ thống** → nhóm **Database (migration)**.
2. Mục nào **✕ Cần sửa**: mở file được ghi trong mục đó (thư mục `supabase/migrations/` trên GitHub hoặc trong VS Code),
   copy **toàn bộ** nội dung.
3. Supabase → **SQL Editor** → **New query** → dán → **Run**. Thấy `Success` là được.
4. Nếu có nhiều mục ✕, chạy **từ trên xuống dưới** (đúng thứ tự trong danh sách, cũng là thứ tự tên file).
5. Tải lại trang Cài đặt → tất cả **✓ Sẵn sàng**.

> Mỗi file chỉ chạy **một lần**. Chạy lại file đã chạy sẽ báo lỗi "already exists": không sao, không hỏng gì, chỉ cần bỏ
> qua.

## 2. Gửi email qua Gmail

Supabase Free chỉ gửi được rất ít email mỗi giờ, nên người dùng mới có thể **không nhận được** email xác nhận / quên mật
khẩu. Dùng Gmail của bạn (miễn phí, khoảng 500 email / ngày).

Làm theo [docs/email.md](email.md) (khoảng 20 phút).

**Kiểm tra:** đăng xuất → **Quên mật khẩu** → nhập email của bạn → hộp thư nhận được thư tiếng Việt từ STAYON trong
1–2 phút, bấm link mở được trang đặt lại mật khẩu.

## 3. Thông báo đẩy

Để nhắc nhở hiện cả khi đã đóng STAYON. Làm theo [docs/push.md](push.md) (khoảng 30 phút).

**Kiểm tra:**
- Cài đặt → Kiểm tra hệ thống → **Biến môi trường cho thông báo đẩy** là **✓ Sẵn sàng** (nếu vừa thêm biến trên Vercel,
  nhớ **Redeploy** rồi tải lại).
- Lịch gửi mỗi phút (Vault + cron), web không tự kiểm được: Supabase → **SQL Editor**, chạy:

  ```sql
  -- Kết quả Vercel trả về gần nhất: 200 = ổn, 401 = sai CRON_SECRET, 503 = thiếu biến môi trường.
  select status_code, created from net._http_response order by created desc limit 5;
  ```

  Không có dòng nào: chưa làm bước 6 trong `docs/push.md`, hoặc chưa thiết bị nào bật thông báo.
- Tạo một lịch có **nhắc trước** 2–3 phút nữa, đóng STAYON, chờ thông báo hiện.

## 4. URL đăng nhập

Supabase → **Authentication** → **URL Configuration**:

- **Site URL**: `https://stayon-vert.vercel.app`
- **Redirect URLs** có đủ: `https://stayon-vert.vercel.app/**` và `http://localhost:3000/**` (để vẫn chạy được trên máy).

**Kiểm tra:** link trong email xác nhận / quên mật khẩu mở đúng `stayon-vert.vercel.app` (không phải `localhost`).

## 5. Thử trên điện thoại

Dùng điện thoại thật, **mạng 4G** (tắt Wi-Fi) để giống người dùng bên ngoài:

- [ ] Đăng ký tài khoản mới bằng một email khác → nhận email xác nhận → đăng nhập được.
- [ ] Thêm lịch, thêm việc, đổi trạng thái việc (kéo ⠿ sang cột khác).
- [ ] iPhone: Safari → **Chia sẻ** → **Thêm vào MH chính** → mở từ biểu tượng → **Cài đặt → Thông báo → Bật**.
      Android: Chrome → Cài đặt → Thông báo → Bật.
- [ ] Nhận được thông báo nhắc nhở khi đã thoát STAYON.
- [ ] Giao diện tối (☾) dễ đọc, không có chữ bị tràn / cuộn ngang.
- [ ] Đăng xuất rồi đăng nhập lại được.

## 6. Tiện ích chặn web (miễn phí)

Không đưa lên Chrome Web Store (tốn 5 USD). Người dùng cài bằng **Load unpacked** theo
[docs/extension.md](extension.md). Gửi họ file zip thư mục tiện ích đã build kèm link hướng dẫn đó.

Tiện ích chỉ chạy trên Chrome / Edge **máy tính**. Không cài tiện ích thì mọi tính năng khác của STAYON vẫn dùng bình
thường.

## 7. Mời người dùng

- Gửi link `https://stayon-vert.vercel.app`, nhắc họ **thêm vào Màn hình chính** trên điện thoại để nhận thông báo.
- Vài ngày đầu, mở **Cài đặt → Kiểm tra hệ thống** và Supabase → **Logs** để xem có lỗi lạ không.
- Mỗi lần merge code mới, Vercel tự cập nhật web. Nếu task có **migration**, chạy migration **trước** (bước 1) rồi mới
  merge.

## 8. Giới hạn của gói miễn phí

Không tốn tiền, nhưng có vài giới hạn (xem trang giá của từng dịch vụ để biết số mới nhất):

| Dịch vụ | Cần biết |
|---|---|
| Supabase Free | Project **tạm dừng** nếu không ai dùng khoảng 1 tuần; vào Supabase bấm **Restore** là chạy lại. Database khoảng 500 MB, dư cho vài nghìn người dùng. |
| Vercel Hobby | Dành cho dự án **cá nhân, phi thương mại**. Nếu sau này thu tiền người dùng thì phải lên gói trả phí. |
| Gmail SMTP | Khoảng 500 email / ngày. |
| GitHub Actions | Miễn phí vì repo đang **công khai**. |

Không nâng gói nào khi chưa cần; nếu có lúc cần, hỏi lại trước khi bấm.
