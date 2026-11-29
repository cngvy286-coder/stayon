# Cài tiện ích STAYON Focus trên Chrome

**STAYON Focus** là tiện ích Chrome chặn các trang web gây xao nhãng theo **luật** bạn đặt ở trang
**Tập trung** của STAYON (ví dụ: chặn `youtube.com` từ 08:00 đến 11:30, Thứ Hai đến Thứ Sáu).

Trang web STAYON chỉ **lưu** luật. Muốn trình duyệt **chặn thật**, bạn cần cài tiện ích này.
Tiện ích chưa có trên Chrome Web Store, nên bạn cài bằng **chế độ dành cho nhà phát triển**
(Developer mode). Cách này miễn phí và mất khoảng 5 phút.

> Chữ trên giao diện Chrome được ghi cả **tiếng Việt** và **(tiếng Anh)**, vì tùy ngôn ngữ của Chrome.

## Mục lục

1. [Cần chuẩn bị](#1-cần-chuẩn-bị)
2. [Build tiện ích](#2-build-tiện-ích)
3. [Cài vào Chrome](#3-cài-vào-chrome)
4. [Dùng thử](#4-dùng-thử)
5. [Cập nhật khi có code mới](#5-cập-nhật-khi-có-code-mới)
6. [Tạm tắt hoặc gỡ tiện ích](#6-tạm-tắt-hoặc-gỡ-tiện-ích)
7. [Tiện ích xin quyền gì, vì sao](#7-tiện-ích-xin-quyền-gì-vì-sao)
8. [Gặp lỗi thì làm gì](#8-gặp-lỗi-thì-làm-gì)

## 1. Cần chuẩn bị

- **Google Chrome** (hoặc Microsoft Edge) **bản 116 trở lên**, trên **máy tính**.
  Tiện ích không chạy trên điện thoại.
- **Node.js** bản LTS (kiểm tra bằng lệnh `node -v`).
- **Mã nguồn STAYON** đã tải về và đã cài thư viện:

  ```bash
  git clone https://github.com/cngvy286-coder/stayon.git
  cd stayon
  npm install
  ```

- **Tài khoản STAYON** để đăng nhập trong tiện ích.
- File **`.env.local`** ở thư mục gốc của dự án, có 2 dòng:

  ```bash
  NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  ```

  - Nếu bạn đã chạy web STAYON trên máy (`npm run dev`) thì file này **đã có sẵn**, bỏ qua bước này.
  - Nếu chưa: copy `.env.example` thành `.env.local`, rồi lấy 2 giá trị trong
    **Supabase Dashboard → Project Settings → Data API / API Keys**.
    Dùng project Supabase của chính bạn, và chạy các file trong `supabase/migrations/` theo thứ tự
    (SQL Editor) như trong [README](../README.md#deploy).
  - Chỉ dùng **publishable key** (`sb_publishable_...`). **Không bao giờ** dùng secret key
    (`sb_secret_...`): lệnh build sẽ từ chối nếu thấy secret key.

## 2. Build tiện ích

Mở terminal ở thư mục dự án và chạy:

```bash
npm run build:extension
```

Thấy dòng sau là thành công:

```text
STAYON Focus built into extension\dist (app: https://stayon-vert.vercel.app)
```

Tiện ích đã build nằm trong thư mục **`extension/dist`**. Đây là thư mục bạn sẽ chọn ở bước 3.

> **Bạn tự deploy STAYON lên địa chỉ khác?** Đặt biến `STAYON_APP_URL` trước khi build để tiện ích
> mở đúng web của bạn và nhận đồng bộ tức thì từ đó:
>
> ```bash
> # macOS / Linux / Git Bash
> STAYON_APP_URL=https://ten-cua-ban.vercel.app npm run build:extension
> ```
>
> ```powershell
> # PowerShell (Windows)
> $env:STAYON_APP_URL = "https://ten-cua-ban.vercel.app"; npm run build:extension
> ```

## 3. Cài vào Chrome

1. Mở tab mới, gõ `chrome://extensions` rồi Enter.
   Trên Edge thì gõ `edge://extensions`.
2. Bật công tắc **Chế độ dành cho nhà phát triển (Developer mode)** ở góc trên bên phải.
3. Bấm **Tải tiện ích đã giải nén (Load unpacked)**.
4. Chọn thư mục **`extension/dist`** trong dự án, rồi bấm **Chọn thư mục (Select Folder)**.
   Chọn đúng thư mục `dist`, không chọn `extension`.
5. Thẻ **STAYON Focus** hiện ra, không có nút đỏ **Lỗi (Errors)** là được.
6. Ghim tiện ích lên thanh công cụ cho dễ dùng: bấm biểu tượng **mảnh ghép 🧩** cạnh thanh địa chỉ,
   rồi bấm **ghim 📌** cạnh STAYON Focus.

> Chrome có thể cảnh báo tiện ích "đọc và thay đổi dữ liệu trên mọi trang web". Lý do ở
> [mục 7](#7-tiện-ích-xin-quyền-gì-vì-sao).

> **Không** bấm **Đóng gói tiện ích (Pack extension)**. Nút đó tạo file `.crx` và `.pem` dùng để phát hành,
> bạn không cần.

## 4. Dùng thử

1. Bấm biểu tượng **STAYON Focus** trên thanh công cụ, rồi đăng nhập bằng **email và mật khẩu STAYON**.
   Popup hiện email của bạn và số luật đang bật.
   Trên trang **Tập trung** của STAYON, dải hướng dẫn cài tiện ích được thay bằng dòng
   **"✓ Tiện ích STAYON Focus đang hoạt động trên trình duyệt này"**.
2. Mở web STAYON, vào trang **Tập trung**, bấm **Thêm luật**:
   - Trang web cần chặn: `youtube.com`
   - Ngày: bấm **Mỗi ngày**
   - Khung giờ: chọn khoảng **bao gồm giờ hiện tại**, ví dụ bây giờ 14:20 thì chọn 14:00 – 15:00.
   - Bấm **Lưu luật**.
3. Mở `youtube.com`. Bạn sẽ thấy trang **"Đang tập trung 🎯"**, kèm giờ hết chặn.
4. Tắt công tắc của luật đó trên trang Tập trung, rồi mở lại `youtube.com`: vào được bình thường.

**Tiện ích hoạt động thế nào?**

- Luật chặn luôn cả **tên miền con**. Chặn `youtube.com` thì `m.youtube.com` và `www.youtube.com`
  cũng bị chặn.
- **Đồng bộ luật:**
  - **Ngay lập tức** khi bạn thêm, sửa, xóa hoặc bật/tắt luật trên trang Tập trung, trong chính Chrome
    đã cài tiện ích.
  - Khi mở popup, khi mở Chrome, và **mỗi 5 phút**. Nhờ vậy luật sửa trên điện thoại hoặc máy khác
    cũng được cập nhật.
  - Nút **Đồng bộ ngay** trong popup để lấy luật mới ngay khi cần.
- **Mỗi phút** tiện ích kiểm tra lại giờ: tới giờ bắt đầu thì tab đang mở trang đó cũng bị chuyển
  sang trang chặn; hết giờ thì vào lại được.
- Khung giờ tính theo **múi giờ của tài khoản**, mặc định là **giờ Việt Nam** (`Asia/Ho_Chi_Minh`),
  dù máy tính của bạn đặt múi giờ nào. Khung qua đêm (ví dụ 22:00 – 01:00) thuộc về ngày bắt đầu.
- Mất mạng thì tiện ích vẫn chặn theo luật đã tải gần nhất.

## 5. Cập nhật khi có code mới

Khi tải code mới về (`git pull`) có thay đổi trong thư mục `extension/`:

1. Chạy lại `npm run build:extension`.
2. Mở `chrome://extensions`, bấm nút **↻ Tải lại (Reload)** trên thẻ STAYON Focus.
3. Bấm **F5** ở các tab STAYON đang mở, để đồng bộ tức thì hoạt động lại.

Bạn không cần đăng nhập lại.

## 6. Tạm tắt hoặc gỡ tiện ích

Mở `chrome://extensions`, tìm thẻ **STAYON Focus**:

- **Tạm tắt:** gạt công tắc trên thẻ sang tắt. Bật lại khi cần.
- **Gỡ hẳn:** bấm **Xóa (Remove)**. Phiên đăng nhập lưu trong tiện ích bị xóa theo.
  Luật của bạn vẫn còn trên STAYON.
- **Đăng xuất** (vẫn giữ tiện ích): mở popup, bấm **Đăng xuất**. Sau đó tiện ích không chặn gì nữa.

> STAYON Focus là công cụ **hỗ trợ kỷ luật**, không phải khóa cứng: bạn luôn tự tắt được.

## 7. Tiện ích xin quyền gì, vì sao

| Quyền | Để làm gì |
| --- | --- |
| `declarativeNetRequest` | Chuyển trang bị chặn sang màn hình "Đang tập trung". Chrome tự áp luật, tiện ích không xem trang bạn mở. |
| Truy cập mọi trang web (`<all_urls>`) | Bạn có thể chặn bất kỳ tên miền nào, nên tiện ích cần quyền chuyển hướng trên mọi trang. |
| `tabs` | Chuyển các tab **đang mở** trang bị chặn khi tới giờ. |
| `alarms` | Hẹn giờ kiểm tra mỗi phút và đồng bộ mỗi 5 phút. |
| `storage` | Lưu phiên đăng nhập và luật đã tải, **chỉ trên máy bạn**. |

- Tiện ích **không đọc nội dung** trang nào và **không lưu mật khẩu**.
- Tiện ích chỉ đọc luật của chính bạn, bằng phiên đăng nhập của bạn. Supabase chặn mọi dữ liệu
  của người khác (Row Level Security).
- Trên trang STAYON, tiện ích có một đoạn script nhỏ chỉ để nghe tín hiệu "luật vừa đổi". Tín hiệu
  này không kèm dữ liệu.

## 8. Gặp lỗi thì làm gì

| Bạn thấy | Nguyên nhân thường gặp | Cách xử lý |
| --- | --- | --- |
| Có luật mà trang **không bị chặn** | Luật không có **hôm nay** (vd. đặt T2–T6 mà hôm nay Thứ Bảy), hoặc giờ hiện tại **ngoài khung giờ** | Sửa ngày / giờ của luật. Luật đang hiệu lực có nhãn **Đang chặn** trên trang Tập trung. |
| Vẫn không bị chặn | Chưa đăng nhập trong popup, hoặc luật đang tắt | Mở popup: phải thấy email và mục "Đang chặn ngay lúc này". Bấm **Đồng bộ ngay**. |
| Giờ chặn lệch vài tiếng | Luật tính theo giờ Việt Nam, còn bạn đang ở múi giờ khác | Đặt khung giờ theo giờ Việt Nam. Chưa có trang đổi múi giờ. |
| Popup báo "Email hoặc mật khẩu không đúng." | Sai email / mật khẩu | Đăng nhập lại; quên mật khẩu thì dùng **Quên mật khẩu** trên web. |
| Popup báo "Bạn chưa xác nhận email…" | Chưa bấm link trong email đăng ký | Mở hộp thư, bấm link xác nhận, rồi đăng nhập lại. |
| Popup báo "Không kết nối được tới STAYON…" | Mất mạng | Kiểm tra mạng. Trong lúc đó tiện ích vẫn chặn theo luật đã tải. |
| `npm run build:extension` báo `Missing NEXT_PUBLIC_SUPABASE_URL…` | Chưa có `.env.local` hoặc thiếu biến | Làm lại [mục 1](#1-cần-chuẩn-bị). |
| Build báo `Refusing to build: … SECRET key` | Dán nhầm secret key | Thay bằng **publishable key** `sb_publishable_...`. |
| Sửa code / build lại mà tiện ích vẫn như cũ | Chưa tải lại tiện ích | Bấm **↻ Tải lại** ở `chrome://extensions` ([mục 5](#5-cập-nhật-khi-có-code-mới)). |
| Trang Tập trung vẫn hiện dải "hãy cài tiện ích" dù đã cài | Tiện ích bản cũ (trước 0.2.0), đang tắt, hoặc tab mở trước khi cài | Build lại, bấm **↻ Tải lại**, rồi **F5** trang Tập trung. |
| Đổi luật trên web mà phải chờ mới chặn | Tab STAYON mở từ trước khi cài / tải lại tiện ích | Bấm **F5** ở tab STAYON. |
| Lỗi "Manifest file is missing or unreadable" khi cài | Chọn nhầm thư mục | Chọn đúng **`extension/dist`** (sau khi đã build). |
| Thấy file `extension/dist.crx` và `.pem` | Đã bấm **Đóng gói tiện ích** | Không cần, xóa được. Hai file này không được đưa lên Git. |
| Điện thoại không chặn | Tiện ích chỉ chạy trên Chrome / Edge máy tính | Trên điện thoại vẫn dùng được web STAYON để quản lý luật. |
