                # Kế hoạch MVP — STAYON

**Kích thước task**
- **S** (nhỏ): 1–2 file, thay đổi ít code. Ví dụ: thêm nút "Thêm lịch".
- **M** (vừa): 3–5 file, có logic hoặc DB.
- **L** (lớn): nhiều file, nhiều tầng (DB + server + UI + bảo mật). Ví dụ: hệ thống đăng nhập.

**Quy trình mỗi task:** làm đúng một task → chạy lint, typecheck, test, build → chạy thử `npm run dev` → người dùng duyệt → sang task tiếp theo.
Các task gắn 👤 cần **bạn tự làm hoặc đồng ý** (tạo tài khoản, deploy...).

---

## Giai đoạn 0 — Khởi tạo & chạy được trên Localhost

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 0.1 | Khởi tạo Next.js (TS, Tailwind, ESLint, App Router, `src/`, alias `@/`) | S | `package.json`, `src/app/*` | `npm run dev` mở được http://localhost:3000 |
| 0.2 | Thêm Prettier, script `typecheck`, `format` | S | `package.json`, `.prettierrc` | Cả 3 lệnh chạy không lỗi |
| 0.3 | Cài Vitest + React Testing Library, viết 1 test mẫu | S | `vitest.config.ts`, `src/**/*.test.tsx` | `npm run test` pass |
| 0.4 | 👤 Tạo project Supabase (gói **Free**), lấy URL + anon key | S | `.env.local`, `.env.example` | Có đủ biến môi trường, `.env.local` đã nằm trong `.gitignore` |
| 0.5 | Tạo Supabase client (browser + server) bằng `@supabase/ssr` | S | `src/lib/supabase/*` | Gọi thử Supabase không lỗi |
| 0.6 | Layout chung (Header, Sidebar) + landing page | M | `src/components/layout/*`, `src/app/page.tsx` | Giao diện hiển thị tốt trên desktop và mobile |

## Giai đoạn 1 — Hệ thống đăng nhập (L)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 1.1 | Migration bảng `profiles` + trigger tự tạo profile khi đăng ký + RLS | M | `supabase/migrations/*` | User chỉ đọc/sửa được profile của mình |
| 1.2 | Trang Đăng ký / Đăng nhập (email + mật khẩu), validate bằng Zod | M | `src/app/(auth)/*`, Server Actions | Đăng ký, đăng nhập thành công; lỗi hiển thị bằng tiếng Việt |
| 1.3 | Proxy (Next 16, thay middleware) refresh session + chặn route `(app)` khi chưa đăng nhập | M | `src/proxy.ts`, `src/lib/supabase/proxy.ts` | Chưa đăng nhập vào `/dashboard` sẽ bị chuyển về `/login` |
| 1.4 | Đăng xuất + Quên mật khẩu / đặt lại mật khẩu | M | `src/app/(auth)/forgot-password/*` | Nhận email đặt lại mật khẩu, đổi được mật khẩu |

## Giai đoạn 2 — Thời khóa biểu

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 2.1 | Migration bảng `events` (title, start_at, end_at, color, note) + RLS | S | `supabase/migrations/*` | RLS theo `user_id` |
| 2.2 | Trang lịch dạng tuần (chỉ hiển thị) | M | `src/app/(app)/schedule/*`, `components/schedule/*` | Hiện đúng sự kiện của tuần, chuyển được tuần trước/sau |
| 2.3 | **Nút "Thêm lịch"** mở modal form | S | `components/schedule/AddEventButton.tsx` | Bấm nút → modal hiện ra |
| 2.4 | Lưu sự kiện từ form (Server Action) | S | `schedule/actions.ts` | Thêm xong lịch cập nhật ngay |
| 2.5 | Sửa / xóa sự kiện | S | `components/schedule/*` | Sửa/xóa có hỏi xác nhận |
| 2.6 | Sự kiện lặp lại hàng tuần (thời khóa biểu cố định) | M | migration + UI | Môn học lặp lại đúng các thứ đã chọn |

## Giai đoạn 3 — Công việc & tiến độ

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 3.1 | Migration bảng `tasks` (title, due_at, status, priority) + RLS | S | `supabase/migrations/*` | RLS theo `user_id` |
| 3.2 | Danh sách task + thêm task | M | `src/app/(app)/tasks/*` | Thêm và xem được task |
| 3.3 | Đổi trạng thái (todo / doing / done), sửa, xóa | S | `components/tasks/*` | Trạng thái lưu vào DB |
| 3.4 | Dashboard: % hoàn thành, task hôm nay, sự kiện sắp tới | M | `src/app/(app)/dashboard/*` | Số liệu khớp dữ liệu thật |

## Giai đoạn 4 — Nhắc nhở

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 4.1 | Thêm trường `remind_before_minutes` cho events/tasks | S | migration + form | Chọn được "nhắc trước 5/15/30 phút" |
| 4.2 | Xin quyền thông báo + nhắc bằng Notifications API khi tab đang mở | M | `hooks/useReminders.ts` | Thông báo hiện đúng giờ |
| 4.3 | 👤 Web Push: nhắc cả khi đã đóng STAYON (Service Worker, Supabase cron mỗi phút, iPhone qua Màn hình chính) | L | `public/sw.js`, `src/app/api/push/*`, `src/lib/push/*`, `supabase/migrations/*`, `docs/push.md` | Đóng hết tab vẫn nhận thông báo đúng giờ (trễ ≤ 1 phút), mỗi nhắc 1 lần |
| 4.4 | Đăng xuất thì máy đó tự tắt thông báo Web Push | S | `src/components/layout/*`, `src/app/(auth)/actions.ts` | Đăng xuất xong, máy đó không còn nhận nhắc của tài khoản vừa thoát |

## Giai đoạn 5 — Kiểm soát truy cập website (Focus)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 5.1 | Migration bảng `block_rules` (domain, days_of_week, start_time, end_time, enabled) + RLS | S | `supabase/migrations/*` | RLS theo `user_id` |
| 5.2 | Trang quản lý luật chặn (thêm/sửa/xóa/bật-tắt) | M | `src/app/(app)/focus/*` | CRUD hoạt động |
| 5.3 | Chrome Extension MV3: đăng nhập, đồng bộ luật, chặn bằng `declarativeNetRequest` theo khung giờ | L | `extension/*` | Trong khung giờ, mở domain bị chặn sẽ hiện trang "Đang tập trung" |
| 5.4 | Hướng dẫn cài extension ở chế độ Developer (Load unpacked) | S | `docs/extension.md` | Làm theo được từng bước |
| 5.5 | Phiên tập trung: nút ▶ từ việc cần làm, Pomodoro, toàn màn hình | L | `src/app/(app)/tasks/[id]/focus/*`, `src/components/focus-session/*` | Bấm ▶ mở màn hình tập trung; đồng hồ 25/5 chạy đúng |
| 5.6 | Ẩn dải "hãy cài tiện ích" khi trình duyệt đã cài STAYON Focus | S | `src/components/focus/ExtensionStatus.tsx`, `extension/src/content.ts` | Đã cài → dòng "đang hoạt động"; chưa cài → dải hướng dẫn |

## Giai đoạn 6 — Triển khai (chỉ làm khi bạn đồng ý)

| # | Task | Size | Ghi chú |
|---|---|---|---|
| 6.1 | 👤 `git init`, tạo repo GitHub, push code | S | Chỉ làm khi bạn yêu cầu |
| 6.2 | 👤 Kết nối repo với Vercel (gói **Hobby**, miễn phí), khai báo biến môi trường | S | Mỗi lần push lên `main` sẽ tự deploy |
| 6.3 | 👤 Cấu hình Supabase Auth: Site URL + Redirect URLs cho domain Vercel | S | Thiếu bước này đăng nhập trên production sẽ lỗi |
| 6.4 | Kiểm tra lại toàn bộ trên bản production | S | Checklist smoke test |

---

## Giai đoạn 7 — Bảo mật (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 7.1 | ~~Đăng nhập 2 lớp~~ — **❌ Đã hủy 29/11/2026** (giữ đăng nhập bằng mật khẩu; xem `docs/tasks/7.1.md`) | L | `supabase/migrations/*` (dọn database) | Database về như trước 7.1 |

## Giai đoạn 8 — Tài khoản (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 8.1 | Trang Cài đặt: đổi tên hiển thị và múi giờ | M | `src/app/(app)/settings/*`, `src/components/settings/*` | Đổi tên / múi giờ, lưu được; lịch, việc, lời chào dùng giá trị mới |
| 8.2 | 👤 Gửi email qua Gmail SMTP (miễn phí) + mẫu thư tiếng Việt | S | `docs/email.md`, `supabase/templates/*` | Người dùng khác nhận được thư xác nhận / đặt lại mật khẩu bằng tiếng Việt |
| 8.3 | Đổi mật khẩu trong Cài đặt (khi đang đăng nhập) | S | `src/app/(app)/settings/*` | Nhập mật khẩu hiện tại + mới, đổi được |

## Giai đoạn 9 — Thống kê (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 9.1 | Trang Thống kê: việc hoàn thành theo ngày / tuần, tỉ lệ đúng hạn, chuỗi ngày | M | `src/app/(app)/stats/*`, `src/components/stats/*`, `src/lib/stats/*` | Xem được biểu đồ 7 ngày / 8 tuần, số liệu khớp danh sách việc |
| 9.2 | 👤 Ghi thời gian tập trung (Pomodoro) và thêm vào Thống kê | M | `supabase/migrations/*`, `src/components/focus-session/*`, `src/lib/stats/*` | Xong một phiên làm việc thì số phút tập trung tăng đúng |

## Giai đoạn 10 — Công việc nâng cao (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 10.1 | 👤 Việc con (checklist): chia một việc thành các bước nhỏ | M | `supabase/migrations/*`, `src/components/tasks/*`, `src/app/(app)/tasks/actions.ts` | Thêm / tick / xóa bước trong một việc; việc hiện "2/5 bước" và thanh tiến độ |
| 10.2 | 👤 Công việc lặp lại: xong lần này thì tự tạo lần sau (hằng ngày / T2–T6 / hằng tuần / hằng tháng) | M | `supabase/migrations/*`, `src/components/tasks/*`, `src/lib/validation/task.ts` | Tick xong một việc lặp lại → việc lần sau tự hiện với hạn chót mới, không bị nhân đôi |
| 10.3 | Tìm & lọc công việc: tìm theo tên / ghi chú, lọc theo ưu tiên và hạn chót | S | `src/lib/tasks/*`, `src/components/tasks/*` | Gõ tìm (cả không dấu) hoặc chọn bộ lọc → chỉ còn việc khớp, số đếm mỗi cột đúng |
| 10.4 | Kéo thả công việc giữa các cột (chuột + cảm ứng), vẫn giữ ô chọn trạng thái | M | `src/hooks/useTaskDrag.ts`, `src/components/tasks/*` | Kéo thẻ sang cột khác → đổi trạng thái ngay và được lưu; Esc / thả ngoài → hủy; dùng được trên điện thoại |

## Giai đoạn 11 — Giao diện (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 11.1 | Giao diện tối: chọn Sáng / Tối / Theo máy trong Cài đặt | M | `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/theme/*`, `src/components/settings/*` | Chọn Tối → cả app chuyển tối, tải lại không nháy trắng; "Theo máy" đổi theo máy |
| 11.2 | Nút ☀ / ☾ đổi Sáng ↔ Tối nhanh ở thanh bên và đầu trang công khai | S | `src/components/layout/*`, `src/lib/theme/*` | Bấm nút ở mọi trang → đổi ngay, lưu lại, Cài đặt hiện đúng lựa chọn |

## Giai đoạn 12 — Kết nối ứng dụng khác (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 12.1 | Xuất lịch ra file .ics (thời khóa biểu + hạn chót công việc) để nhập vào Google Calendar / lịch điện thoại | M | `src/lib/calendar/*`, `src/app/api/calendar/*`, `src/components/schedule/*` | Tải `stayon.ics`, nhập vào Google Calendar thấy đúng lịch, lịch lặp, hạn chót; nhập lại không nhân đôi |
| 12.2 | 👤 Link tự đồng bộ lịch: link bí mật để Google Calendar / iPhone đăng ký và tự cập nhật | M | `supabase/migrations/*`, `src/app/api/calendar/*`, `src/components/settings/*` | Dán link vào Google "Từ URL" → thấy lịch STAYON; tạo link mới / tắt → link cũ trả 404 |

## Giai đoạn 13 — Chất lượng (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 13.1 | Kiểm thử e2e bằng Playwright (trình duyệt thật) cho các trang không cần đăng nhập + ảnh chụp sáng / tối | M | `playwright.config.ts`, `tests/*`, `package.json` | `npm run test:e2e` xanh trên máy tính và điện thoại; có ảnh chụp các trang công khai |
| 13.2 | Tự kiểm tra trên GitHub (CI): lint, typecheck, test, build, e2e cho mỗi PR và push lên main | S | `.github/workflows/ci.yml` | PR hiện ✅ cho 2 job "Kiểm tra code" và "E2E"; báo cáo Playwright khi lỗi |

## Giai đoạn 14 — Lịch nâng cao (sau MVP)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 14.1 | Kéo thả trên Lịch tuần: kéo sự kiện sang giờ / ngày khác, kéo mép dưới để đổi thời lượng (máy tính) | M | `src/hooks/useEventDrag.ts`, `src/lib/schedule/eventDrag.ts`, `src/components/schedule/*`, `src/app/(app)/schedule/actions.ts` | Kéo khối lịch → đổi giờ / ngày ngay và được lưu (bước 15 phút); kéo mép dưới → đổi giờ kết thúc; bấm (không kéo) vẫn mở form sửa; Esc → hủy |

## Giai đoạn 15 — Ra mắt (sau MVP, miễn phí)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 15.1 | Chuẩn bị ra mắt: mục "Kiểm tra hệ thống" trong Cài đặt (database đủ bảng / cột, thông báo đẩy đã cấu hình) + hướng dẫn `docs/launch.md` | M | `src/lib/data/systemCheck.ts`, `src/components/settings/SystemCheck.tsx`, `docs/launch.md` | Cài đặt hiện ✅ / ❌ từng mục kèm cách sửa; không lộ giá trị bí mật; có checklist ra mắt từng bước, chỉ dùng dịch vụ miễn phí |
| 15.2 | Hướng dẫn người mới: thẻ "Bắt đầu với STAYON" trên Tổng quan, tự tick khi làm xong từng bước | S | `src/lib/onboarding/steps.ts`, `src/components/dashboard/GettingStarted.tsx` | Người mới thấy 4 bước (thêm lịch, thêm việc, bật thông báo, thử phiên tập trung); bước tự tick theo dữ liệu thật; ẩn được và tự ẩn khi xong hết; không cần migration |
| 15.3 | Tải dữ liệu của tôi: nút trong Cài đặt tải toàn bộ dữ liệu của mình ra file JSON | S | `src/app/api/account/export/route.ts`, `src/lib/data/accountExport.ts`, `src/components/settings/AccountDataSettings.tsx` | Tải được file JSON chỉ có dữ liệu của mình (lịch, việc, việc con, luật chặn, phiên tập trung), không lộ khóa bí mật; chưa đăng nhập → 401; không migration |

## Giai đoạn 16 — Nhắc nhở nâng cao (sau MVP, miễn phí)

| # | Task | Size | File chính | Tiêu chí hoàn thành |
|---|---|---|---|---|
| 16.1 | Trang Nhắc nhở: xem mọi nhắc nhở sắp tới (từ lịch, công việc) + tạo nhắc nhở riêng (một lần / hằng ngày / T2–T6 / hằng tuần) | M | migration `reminders`, `src/app/(app)/reminders/*`, `src/lib/reminders/schedule.ts`, `src/lib/push/sendDueReminders.ts` | Mục "Nhắc nhở" bấm được; thấy danh sách 7 ngày tới; thêm / sửa / xóa nhắc nhở riêng; nhắc nhở riêng hiện trong tab và qua thông báo đẩy như lịch / công việc; RLS theo auth.uid() |

## Hướng dẫn nhanh: cài đặt & chạy thử

```bash
# 1. Cài thư viện
npm install

# 2. Tạo file môi trường từ mẫu rồi điền URL + anon key của Supabase
copy .env.example .env.local     # Windows
#   NEXT_PUBLIC_SUPABASE_URL=...
#   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...   (sb_publishable_..., KHÔNG dùng secret key)

# 3. Chạy local
npm run dev                       # mở http://localhost:3000 bằng Chrome

# 4. Kiểm tra trước khi deploy
npm run lint && npm run typecheck && npm run test && npm run build
```

## Ngoài phạm vi MVP (để sau)
Web Push khi đã đóng tab, đăng nhập bằng Google, đồng bộ Google Calendar, thống kê nâng cao, app mobile.
