# STAYON

[![CI](https://github.com/cngvy286-coder/stayon/actions/workflows/ci.yml/badge.svg)](https://github.com/cngvy286-coder/stayon/actions/workflows/ci.yml)

> Website quản lý thời gian và lịch trình thông minh, giúp bạn **giữ nhịp học tập và làm việc mỗi ngày**.

STAYON cho phép người dùng lập thời khóa biểu, đặt nhắc nhở, theo dõi tiến độ công việc và **chặn các website gây xao nhãng theo khung giờ**, để rèn tính kỷ luật và nâng cao hiệu suất.

🌐 **Demo:** [stayon-vert.vercel.app](https://stayon-vert.vercel.app) — đăng ký tài khoản miễn phí để dùng thử.

🚧 **Trạng thái:** đang phát triển (MVP). Xem lộ trình chi tiết trong [docs/plan.md](docs/plan.md).

## Tính năng

| Tính năng | Mô tả | Trạng thái |
|---|---|---|
| Landing page & layout | Giao diện responsive, tiếng Việt | ✅ Xong |
| Đăng ký / đăng nhập | Supabase Auth, xác nhận email, quên mật khẩu, bảo vệ route | ✅ Xong |
| Thời khóa biểu | Lịch tuần, thêm / sửa / xóa, lịch lặp lại hàng tuần | ✅ Xong |
| Công việc & tiến độ | Danh sách việc, đổi trạng thái, dashboard % hoàn thành | ✅ Xong |
| Nhắc nhở | Thông báo trên trình duyệt; Web Push nhắc cả khi đã đóng STAYON (iPhone: thêm vào Màn hình chính) | ✅ Xong |
| Chế độ tập trung | Luật chặn web theo khung giờ, Chrome Extension, phiên tập trung Pomodoro | ✅ Xong |
| Thống kê | Việc xong theo ngày / tuần, tỉ lệ đúng hạn, chuỗi ngày, theo mức ưu tiên | ✅ Xong |
| Thời gian tập trung | Lưu mỗi phiên Pomodoro chạy hết giờ; Thống kê hiện phút tập trung hôm nay, tuần này, 7 ngày, 8 tuần | ✅ Xong |
| Việc con (checklist) | Chia một việc thành tối đa 20 bước, tick từng bước, hiện "2/5 bước" + thanh tiến độ | ✅ Xong |
| Công việc lặp lại | Hằng ngày / T2–T6 / hằng tuần / hằng tháng; tick xong thì tự tạo lần sau (chép cả các bước) | ✅ Xong |
| Tìm & lọc công việc | Tìm theo tên / ghi chú (gõ không dấu được), lọc theo ưu tiên và hạn chót | ✅ Xong |
| Kéo thả công việc | Nắm ⠿ kéo thẻ việc sang cột khác bằng chuột hoặc ngón tay; Esc / thả ngoài để hủy | ✅ Xong |
| Kéo thả trên Lịch | Trên lưới tuần (máy tính): kéo lịch sang giờ / ngày khác, kéo mép dưới đổi giờ kết thúc (bước 15 phút); lịch lặp lại chỉ đổi giờ | ✅ Xong |
| Kiểm tra hệ thống | Cài đặt hiện ✓ / ✕ từng migration và biến môi trường thông báo đẩy (không lộ giá trị), kèm cách sửa; checklist ra mắt miễn phí ở [docs/launch.md](docs/launch.md) | ✅ Xong |
| Hướng dẫn người mới | Thẻ "Bắt đầu với STAYON" trên Tổng quan: 4 bước (thêm lịch, thêm việc, bật thông báo, thử phiên tập trung) tự tick khi làm xong; ẩn được, tự ẩn sau khi xong hết | ✅ Xong |
| Tải dữ liệu của tôi | Cài đặt → "Dữ liệu của bạn": tải toàn bộ dữ liệu của mình (hồ sơ, lịch, công việc, việc con, luật chặn, phiên tập trung) ra file Excel (mỗi loại một sheet) hoặc JSON, không chứa khóa bí mật | ✅ Xong |
| Trang Nhắc nhở | Xem mọi nhắc nhở 7 ngày tới (lịch, công việc, nhắc riêng) theo từng ngày; tạo / sửa / xóa nhắc nhở riêng (một lần, hằng ngày, T2–T6, hằng tuần), báo trong tab và qua thông báo đẩy | ✅ Xong |
| Giao diện tối | Chọn Sáng / Tối / Theo máy trong Cài đặt (lưu trên từng thiết bị), nút ☀ / ☾ đổi nhanh ở mọi trang, không chớp trắng khi tải trang | ✅ Xong |
| Xuất lịch (.ics) | Tải thời khóa biểu + hạn chót công việc chưa xong để nhập vào Google Calendar / lịch điện thoại | ✅ Xong |
| Đồng bộ lịch | Link bí mật để Google Calendar / iPhone / Outlook đăng ký và tự cập nhật lịch STAYON (Cài đặt → Đồng bộ lịch) | ✅ Xong |
| Cài đặt | Đổi tên hiển thị, múi giờ, mật khẩu; bật thông báo trên từng thiết bị | ✅ Xong |

## Tech stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS 4
- **Backend & Database:** Supabase (PostgreSQL + Row Level Security)
- **Authentication:** Supabase Auth (`@supabase/ssr`)
- **Testing:** Vitest, React Testing Library, Playwright (e2e)
- **Code quality:** ESLint, Prettier
- **Deployment:** Vercel + Supabase Cloud

## Chạy trên máy local

Yêu cầu: Node.js LTS, npm và một project [Supabase](https://supabase.com) (gói Free).

```bash
# 1. Cài thư viện
npm install

# 2. Tạo file môi trường rồi điền Project URL và Publishable key của Supabase
cp .env.example .env.local

# 3. Chạy dev server tại http://localhost:3000
npm run dev
```

## Deploy

Ứng dụng chạy trên **Vercel** (gói Hobby), database và đăng nhập trên **Supabase Cloud** (gói Free).
Mỗi lần merge vào `main`, Vercel tự build và cập nhật bản production.

1. Import repo vào Vercel, framework **Next.js** (giữ cấu hình build mặc định).
2. Khai báo biến môi trường `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Trên Supabase → **Authentication → URL Configuration**: đặt **Site URL** là địa chỉ Vercel và thêm
   `https://<địa-chỉ-vercel>/**`, `http://localhost:3000/**` vào **Redirect URLs**.
4. Chạy các file trong `supabase/migrations/` theo thứ tự (SQL Editor) cho một project Supabase mới.
5. **Email** (xác nhận đăng ký, đặt lại mật khẩu): nối Gmail SMTP miễn phí và dán mẫu thư tiếng Việt
   trong `supabase/templates/`. Hướng dẫn từng bước: **[docs/email.md](docs/email.md)**.
   Link trong thư đi qua `/auth/confirm` (`token_hash`) nên mở được trên mọi máy / trình duyệt.
6. **Nhắc nhở khi đã đóng STAYON** (Web Push): khóa VAPID, Supabase secret key, cron mỗi phút.
   Hướng dẫn từng bước: **[docs/push.md](docs/push.md)**.
7. **Ra mắt cho người khác dùng**: checklist từng bước, chỉ gói miễn phí: **[docs/launch.md](docs/launch.md)**.
   Trong web: **Cài đặt → Kiểm tra hệ thống** báo migration / biến môi trường còn thiếu.

## Chrome Extension (STAYON Focus)

Tiện ích Chrome (Manifest V3) trong thư mục [`extension/`](extension) chặn các trang web theo luật ở trang **Tập trung**.

- Đăng nhập bằng tài khoản STAYON; đọc luật đang bật bằng phiên của người dùng (RLS áp dụng), đồng bộ **ngay khi bạn đổi luật** trên trang Tập trung
  (trang gửi tín hiệu qua content script chỉ chạy trên STAYON), khi mở popup, và mỗi 5 phút để dự phòng.
- Mỗi phút tính lại luật nào đang hiệu lực (dùng chung `src/lib/focus/rules.ts` với web) và chuyển hướng
  trang bị chặn sang màn hình "Đang tập trung" bằng `declarativeNetRequest`.

Cài thử: `npm run build:extension` rồi **Load unpacked** thư mục `extension/dist` ở `chrome://extensions`.
Hướng dẫn từng bước, quyền tiện ích xin và cách xử lý lỗi: **[docs/extension.md](docs/extension.md)**.

## Scripts

| Lệnh | Chức năng |
|---|---|
| `npm run dev` | Chạy môi trường phát triển |
| `npm run build` | Build production |
| `npm run lint` | Kiểm tra code với ESLint |
| `npm run typecheck` | Kiểm tra kiểu TypeScript |
| `npm run test` | Chạy unit test |
| `npm run test:e2e` | Build rồi chạy test e2e trên Chrome thật (cổng 3100, máy tính + điện thoại; xem báo cáo: `npx playwright show-report`) |
| `npm run e2e:screens` | Chụp ảnh các trang công khai sáng / tối vào `test-results/screens/` |
| `npm run format` | Format code với Prettier |

## Kiểm tra tự động (CI)

Mỗi Pull Request vào `main` và mỗi lần push lên `main`, GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) tự chạy 2 job:

- **Kiểm tra code:** `format:check`, `lint`, `typecheck`, `test`, `build:extension`.
- **E2E:** `npm run test:e2e` (build + Playwright trên Chromium). Khi lỗi, báo cáo Playwright được đính kèm ở trang của lần chạy (giữ 7 ngày).

Cài đặt một lần: GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**, thêm
`NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (2 giá trị công khai, giống trong `.env.local`).
Không thêm secret key / service_role.

Tùy chọn: bắt buộc CI xanh mới được merge: **Settings → Rules → Rulesets → New branch ruleset**, nhánh `main`, bật
**Require status checks to pass** và chọn `Kiểm tra code`, `E2E`.

## Cấu trúc thư mục

```
src/
├── app/            # Routes (App Router): landing, (auth), (app)
├── components/     # ui/ dùng chung, layout/, và component theo tính năng
├── lib/supabase/   # Supabase client cho browser và server
├── hooks/          # Custom React hooks
└── types/          # Kiểu TypeScript dùng chung
supabase/migrations # Schema database + RLS policies
extension/          # Chrome Extension cho chế độ tập trung
docs/               # Kế hoạch & tài liệu
```
