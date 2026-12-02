# RoomBook MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Biến giao diện React/Vite starter của RoomBook thành ứng dụng MVP chạy thật đầy đủ 8 module (Auth 2 vai trò + xác nhận email, Xem lịch, Đặt phòng qua Modal, Chống trùng & Đồng thời ở PostgreSQL, Lịch của tôi, Hủy mềm & Quyền sở hữu, Display công khai, Nghiệm thu & Deploy Vercel + Supabase Cloud) mà vẫn giữ nguyên thiết kế UI hiện có.

**Architecture:** Giữ nguyên ứng dụng React 19 + TypeScript + Vite 8 + GSAP hiện tại (`src/App.tsx`, `src/App.css`) và kết nối trực tiếp Supabase Cloud (Auth, PostgreSQL, Row Level Security, Public Read View và 2 hàm RPC `SECURITY DEFINER`: `create_booking` và `cancel_booking`). Chống trùng đồng thời được đảm bảo nguyên tử ở tầng PostgreSQL bằng `EXCLUDE USING gist` trên `tstzrange(start_at, end_at, '[)') WHERE (status = 'active')`, không dùng dữ liệu mẫu hay `localStorage` để thay thế persistence thật, và deploy frontend tĩnh lên Vercel với SPA rewrite.

**Tech Stack:** React 19, TypeScript (`verbatimModuleSyntax`, `erasableSyntaxOnly`), Vite 8, GSAP, `@supabase/supabase-js`, PostgreSQL (`btree_gist`, RLS, RPC) trên Supabase Cloud, Vitest + React Testing Library + jsdom, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-02-roombook-mvp-design.md`

---

## Global Constraints

- **Giữ nguyên thiết kế UI hiện có:** Không đập bỏ bố cục thương hiệu RoomBook trong `src/App.tsx` và `src/App.css` (header, hero, thẻ phòng nổi bật, bento, bảng lịch `rb-table-card`, hệ token màu/font và GSAP ScrollTrigger); tương thích mobile `375px`.
- **Không dùng mock / `localStorage` cho persistence:** Mọi dữ liệu phòng, lịch đặt, trạng thái hủy và Display phải đọc/ghi trực tiếp từ Supabase Cloud; không giữ fallback sang mảng `bookings` mẫu trong `src/data.ts`.
- **Không tin tưởng danh tính từ client:** Mọi thao tác tạo/hủy lịch phải xác minh `auth.uid()` và `profiles.role` ở phía server (PostgreSQL RPC + RLS); khóa `INSERT/UPDATE/DELETE` trực tiếp lên `bookings` từ client.
- **Chuẩn thời gian:** Múi giờ cố định `Asia/Ho_Chi_Minh` (`UTC+07:00`), khung hoạt động `07:00–21:00`, chỉ slot chẵn 1 giờ (`minute = 0, second = 0`), thời lượng `1–3` giờ, khoảng nửa mở `[start_at, end_at)`, không đặt quá khứ (`start_at > now()` theo giờ server), đặt trước tối đa `14` ngày, mục đích `title` dài `3–80` ký tự.
- **Xác thực email:** `Confirm email = ON` trên Supabase Auth, bắt buộc có route `/auth/callback` và cấu hình Redirect URLs cho local + domain Vercel.
- **Quyền riêng tư:** Màn hình `Lịch phòng` công khai và `Display` chỉ đọc qua view `public_active_bookings`, tuyệt đối không trả email hoặc `user_id` người khác về trình duyệt.
- **Ràng buộc TypeScript của repo (`tsconfig.app.json`):** `verbatimModuleSyntax: true` (dùng `import type`), `erasableSyntaxOnly: true` (không dùng `enum`, dùng union literal types), `noUnusedLocals: true`, `noUnusedParameters: true`; `npm run build` và `npm run lint` phải pass không lỗi.
- **Bảo mật khóa bí mật:** Không commit `.env.local`, service-role key, DB password hay PAT vào Git; frontend chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.

---

## Review Focus

Năm nhóm đầu vào / chế độ lỗi có rủi ro cao nhất cần được chốt bằng test cụ thể ở đúng task sở hữu:

1. **Lệch ngày quanh nửa đêm `Asia/Ho_Chi_Minh` (`00:00–06:59` UTC+7) khi máy khách chạy múi giờ khác (ví dụ UTC):** Dùng `toISOString().slice(0, 10)` sẽ nhảy lùi về ngày hôm qua; hàm ngày phải luôn tính theo `Asia/Ho_Chi_Minh`. *(Pinned in Task 2: `src/lib/__tests__/time.test.ts`)*
2. **Link xác nhận email hết hạn, đã dùng hoặc thiếu token khi vào `/auth/callback`:** Không được trắng trang hay treo spinner; phải hiện thông báo lỗi rõ và nút quay về đăng nhập. *(Pinned in Task 3: `src/components/__tests__/AuthCallbackView.test.tsx`)*
3. **Booking kéo dài nhiều giờ (ví dụ `09:00–12:00`) hiển thị trên lưới giờ và màn Display giữa khung giờ (`10:30`):** Bảng lịch phải gộp đúng số cột `colSpan = endHour - startHour` không lệch cột giờ, và Display phải nhận đúng phòng `Đang sử dụng` lúc `10:30` chứ không chỉ so khớp giờ bắt đầu. *(Pinned in Task 4: `src/components/__tests__/ScheduleView.test.tsx` & Task 7: `src/lib/__tests__/displayStatus.test.ts`)*
4. **Double-click nút đặt phòng hoặc bấm gửi ngay sau khi slot vừa trôi qua mốc đầu giờ (`08:59:55` → `09:00:02`):** Nút submit phải bị khóa khi `submitting = true` để tránh gửi đúp gây lỗi `409` giả; khi server trả `400` quá khứ, modal phải giữ nguyên để người dùng chọn giờ khác. *(Pinned in Task 5: `src/components/__tests__/BookingModal.test.tsx`)*
5. **Hủy lịch đã qua giờ bắt đầu hoặc hủy đúp trên tab cũ chưa reload (stale UI):** Server `cancel_booking` phải từ chối và DB không đổi; UI hiển thị lỗi rõ và tải lại danh sách mới nhất. *(Pinned in Task 1: `scripts/verify-db-contracts.mjs` & Task 6: `src/components/__tests__/MyBookingsView.test.tsx`)*

---

## File Structure Map

| File | Trách nhiệm duy nhất | Task |
|---|---|---|
| `supabase/migrations/202612020001_roombook_mvp.sql` | Bảng `rooms`, `profiles`, `bookings`, `btree_gist` + `EXCLUDE`, trigger `profiles`, RLS, `public_active_bookings`, RPC `create_booking` & `cancel_booking` | Task 1 |
| `supabase/seed.sql` | Seed 3 phòng cố định (`a`, `b`, `c`) idempotent | Task 1 |
| `scripts/verify-db-contracts.mjs` | Script kiểm thử hợp đồng DB/RPC/RLS/đồng thời trực tiếp trên Supabase Cloud | Task 1 |
| `.env.example` | Khai báo biến môi trường mẫu (frontend `VITE_*` và test script) | Task 2 |
| `vitest.config.ts` | Cấu hình Vitest + jsdom + setup React Testing Library | Task 2 |
| `src/types/roombook.ts` | Toàn bộ union types & interfaces domain (`Room`, `Profile`, `PublicBooking`, `MyBooking`, `BookingPrefill`, `ApiError`) | Task 2 |
| `src/lib/supabase.ts` | Khởi tạo Supabase client, fail-fast khi thiếu env | Task 2 |
| `src/lib/time.ts` | Xử lý ngày/giờ chuẩn `Asia/Ho_Chi_Minh`, slot `07:00–21:00`, cửa sổ 14 ngày | Task 2 |
| `src/lib/errors.ts` | Ánh xạ mã lỗi Supabase/Postgres (`23P01`, `42501`, `22023`, `P0002`, Auth) sang HTTP semantics & thông báo tiếng Việt | Task 2 |
| `src/services/authService.ts` | Gọi Supabase Auth (đăng ký, đăng nhập, đăng xuất, đổi code callback, đọc profile) | Task 3 |
| `src/hooks/useAuth.ts` | Quản lý state phiên đăng nhập & vai trò `student`/`admin` | Task 3 |
| `src/components/AuthModal.tsx` | Modal đăng nhập / đăng ký + trạng thái chờ xác nhận email | Task 3 |
| `src/components/AuthCallbackView.tsx` | Xử lý route `/auth/callback` sau khi bấm link xác nhận email | Task 3 |
| `src/services/scheduleService.ts` | Truy vấn `rooms` và `public_active_bookings` theo ngày/phòng | Task 4 |
| `src/components/ScheduleView.tsx` | Trang `Lịch phòng` thật (chọn ngày, lọc phòng, bảng 14 giờ `07:00–21:00`, click ô trống) | Task 4, 5 |
| `src/services/bookingService.ts` | Gọi RPC `create_booking`, `cancel_booking` và truy vấn `bookings` cho `Lịch của tôi` / `Admin` | Task 5, 6 |
| `src/components/BookingModal.tsx` | Modal tạo lịch đặt phòng (prefill, validate form, gọi RPC, hiện lỗi `409`/`400`) | Task 5 |
| `src/components/MyBookingsView.tsx` | Trang `Lịch của tôi` + tab phụ `Quản lý tất cả lịch` cho Admin + hủy mềm | Task 6 |
| `src/lib/displayStatus.ts` | Hàm thuần tính trạng thái phòng hiện tại & lịch sắp tới cho màn Display | Task 7 |
| `src/components/DisplayView.tsx` | Trang `Display` công khai (auto-refresh 30s, chế độ toàn màn hình, ẩn PII) | Task 7 |
| `src/App.tsx` & `src/App.css` | Tích hợp điều hướng (`Tổng quan`, `Lịch phòng`, `Lịch của tôi`, `Display`, `Lộ trình`), route `/auth/callback` & `/display`, giữ thiết kế RoomBook | Task 3, 4, 5, 6, 7 |
| `vercel.json` | SPA rewrite cho `/auth/callback` và `/display` trên Vercel | Task 8 |
| `docs/superpowers/verification/2026-12-02-mvp-evidence.md` | Báo cáo bằng chứng nghiệm thu đủ `AC-01`–`AC-15` | Task 8 |

---

## Quyền Dịch vụ Ngoài Cần Chuẩn Bị (External Service Permissions)

| Dịch vụ ngoài | Quyền / Thao tác cần thiết | Task sử dụng | Ghi chú bảo mật |
|---|---|---|---|
| **Supabase Cloud (Project)** | Quyền **Owner/Developer** trên project Supabase để chạy SQL migration (`btree_gist`, bảng, RLS, view, RPC) qua SQL Editor hoặc Supabase CLI/MCP | Task 1, Task 8 | Không đưa DB password hay `service_role` key vào mã nguồn frontend hoặc repo Git |
| **Supabase Cloud (Auth & SMTP)** | Quyền cấu hình **Authentication → Providers (Email: Confirm email = ON)**, **URL Configuration (`Site URL`, `Redirect URLs`)**, và (tùy chọn) **Custom SMTP** hoặc tạo/confirm sẵn 3 user test (`student A`, `student B`, `admin`) | Task 1, Task 3, Task 8 | Redirect URLs cần khai báo cả `http://localhost:5173/auth/callback` và `https://<domain>.vercel.app/auth/callback` |
| **Vercel** | Tài khoản Vercel có quyền tạo/import project, cấu hình Environment Variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) và trigger production deploy | Task 8 | Chỉ cấu hình anon/publishable key lên Vercel |
| **Git Remote (tùy chọn deploy)** | Quyền kết nối repo Git (nếu deploy Vercel qua Git integration); nếu deploy qua `vercel` CLI thì không cần kết nối GitHub ngay | Task 8 | Không tự push hoặc tạo GitHub issue/PR khi chưa được duyệt |

---

## Những Quyết Định Còn Thiếu (Open Decisions cần xác nhận trước khi chạy code)

1. **Project Supabase Cloud:** Nhóm đã có sẵn `project_ref`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` hay cần tạo mới project trên Supabase Cloud trước Task 1?
2. **SMTP khi `Confirm email = ON`:** Nhóm có sẵn **Custom SMTP** (ví dụ Resend/Brevo/Gmail App Password) để test đăng ký nhiều lần không, hay dùng SMTP mặc định (~2 email/giờ) kết hợp tạo sẵn 3 tài khoản đã xác nhận (`student A`, `student B`, `admin`) trên Supabase Dashboard + chạy 1 lượt xác nhận email thật cho AC-14?
3. **Cách deploy lên Vercel:** Deploy bằng cách nối repo Git (GitHub → Vercel) hay deploy trực tiếp từ máy qua **Vercel CLI**?
4. **Email tài khoản test (`student A`, `student B`, `admin`):** Có yêu cầu định dạng email cụ thể (ví dụ đuôi email trường) hay dùng email test tự do do người triển khai cấu hình?
5. **Tab `Lộ trình` (`learning`) trên bản Deploy:** Giữ nguyên tab `Lộ trình` như bản starter (đề xuất trong spec) hay ẩn khỏi thanh điều hướng khi bàn giao khách hàng?

---

## Tasks

### Task 1: Supabase Cloud Schema, Constraints, RLS, Public View & RPC (`create_booking`, `cancel_booking`)

- **Mục tiêu:** Dựng toàn bộ tầng dữ liệu và bảo mật server-side trên Supabase Cloud cho 3 phòng cố định, phân quyền `student`/`admin`, view công khai ẩn PII, chống trùng đồng thời nguyên tử bằng `EXCLUDE USING gist`, và 2 hàm RPC `create_booking`, `cancel_booking`.
- **AC ID:** `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-09`, `AC-10`, `AC-11`, `AC-12`, `AC-13` (tầng DB/Server).
- **Phụ thuộc:** Quyền truy cập Supabase Cloud project (chạy SQL migration + cấu hình Auth + tạo/confirm sẵn 3 user test `student A`, `student B`, `admin`).
- **In / Output (Interfaces):**
  - *Consumes:* Supabase Cloud PostgreSQL + Supabase Auth (`auth.users`, `auth.uid()`).
  - *Produces:*
    - Tables: `public.rooms(id, name, capacity, location, area, sort_order)`, `public.profiles(id, full_name, role, created_at)`, `public.bookings(id, room_id, user_id, title, start_at, end_at, status, cancelled_at, cancelled_by, cancelled_by_role, cancel_reason, created_at)`.
    - View: `public.public_active_bookings(id, room_id, title, start_at, end_at, is_mine)`.
    - RPCs:
      - `public.create_booking(p_room_id text, p_start_at timestamptz, p_end_at timestamptz, p_title text) returns public.bookings`
      - `public.cancel_booking(p_booking_id uuid, p_reason text default null) returns public.bookings`
- **Files:**
  - Create: `supabase/migrations/202612020001_roombook_mvp.sql`
  - Create: `supabase/seed.sql`
  - Test: `scripts/verify-db-contracts.mjs`

- [ ] **Step 1: Viết script kiểm thử hợp đồng DB (`scripts/verify-db-contracts.mjs`) chạy trước (failing test)**
  - Script dùng native `fetch` của Node (không phụ thuộc package ở Task 2) đọc biến env không có prefix `VITE_` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `TEST_STUDENT_A_EMAIL/PASSWORD`, `TEST_STUDENT_B_EMAIL/PASSWORD`, `TEST_ADMIN_EMAIL/PASSWORD`), đăng nhập qua `/auth/v1/token?grant_type=password` rồi gọi trực tiếp `/rest/v1/...` và `/rest/v1/rpc/...` trên Supabase Cloud để kiểm chứng chính xác cả HTTP status lẫn mã lỗi Postgres:
    1. `rooms` trả đủ 3 phòng (`a`, `b`, `c`); `public_active_bookings` không chứa cột `user_id`/`email`.
    2. Client `INSERT`/`UPDATE` trực tiếp vào `bookings` bị RLS chặn.
    3. `create_booking` với `09:00–11:00` thành công; trùng hoàn toàn (`09:00–11:00`), trùng một phần (`10:00–12:00`), bao chứa (`08:00–11:00`) bị từ chối với mã Postgres `23P01` / HTTP `409`.
    4. Liền kề (`11:00–12:00`) và khác phòng cùng giờ (`b`, `09:00–11:00`) thành công.
    5. Dữ liệu sai (`09:30–10:30` lẻ phút, `end <= start`, thời lượng `4h`, ngoài `07:00–21:00`, quá khứ, quá 14 ngày, `title` < 3 ký tự) bị từ chối với `22023` / HTTP `400`, DB không đổi.
    6. **Đồng thời (`AC-08`):** `Promise.all` gửi 2 lời gọi `create_booking` song song từ `student A` và `student B` vào cùng phòng `c` khung `14:00–15:00` ngày mai → đúng 1 thành công, 1 lỗi `23P01`/`409`, truy vấn DB chỉ có đúng 1 dòng `active`.
    7. **Quyền hủy (`AC-09`, `AC-10`, `AC-11`, `AC-12`):** `student B` gọi `cancel_booking` lên lịch của `A` → lỗi `42501` / HTTP `403`, dòng DB giữ nguyên `active`; `student A` tự hủy → `status = 'cancelled'`, `cancelled_by_role = 'student'`; đặt lại khung giờ vừa hủy → thành công; hủy lại dòng đã hủy hoặc lịch đã qua giờ bắt đầu (Review Focus #5) → từ chối `400/409`; `admin` hủy lịch `active` của `A` kèm `p_reason` → thành công với `cancelled_by_role = 'admin'`.
    8. Dọn sạch dữ liệu test tạo trong phiên bằng cách hủy các lịch test còn `active` (hoặc dùng khung ngày riêng).

- [ ] **Step 2: Chạy script để xác nhận fail trước khi áp migration**
  - Run: `node scripts/verify-db-contracts.mjs`
  - Expected: FAIL vì bảng/RPC chưa tồn tại trên Supabase Cloud.

- [ ] **Step 3: Viết `supabase/migrations/202612020001_roombook_mvp.sql` và `supabase/seed.sql`**
  - Bật `create extension if not exists btree_gist;`.
  - Tạo `rooms`, `profiles` (trigger `handle_new_user` trên `auth.users` gán `role = 'student'`, RLS cấm user tự update `role`), `bookings` (ràng buộc `end_at > start_at`, `EXCLUDE USING gist (room_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'active')`).
  - Khóa toàn bộ quyền ghi trực tiếp lên `bookings` cho `anon`/`authenticated`; chỉ cấp `SELECT` cho chủ lịch (`user_id = auth.uid()`) hoặc `admin` (qua helper `is_admin()`).
  - Tạo view `public_active_bookings` (`security_invoker = false` hoặc hàm trả về an toàn) expose đúng 6 cột `id, room_id, title, start_at, end_at, (user_id = auth.uid()) as is_mine` với `status = 'active'`, cấp `SELECT` cho `anon` và `authenticated`.
  - Tạo `create_booking` (`SECURITY DEFINER`, `set search_path = public`): kiểm tra `auth.uid()`, chuyển `p_start_at`/`p_end_at` qua `AT TIME ZONE 'Asia/Ho_Chi_Minh'`, kiểm tra cùng ngày, `extract(minute)` = 0, `extract(second)` = 0, giờ trong `7..21`, thời lượng `1..3` giờ, `p_start_at > now()`, ngày trong `<= 14` ngày tới, `char_length(trim(p_title)) between 3 and 80`; ném `errcode = '22023'` khi vi phạm dữ liệu và để `23P01` bubble tự nhiên thành HTTP `409`.
  - Tạo `cancel_booking` (`SECURITY DEFINER`, `set search_path = public`): kiểm tra `auth.uid()`, tìm booking (`P0002` nếu không thấy), kiểm tra `user_id = auth.uid() OR is_admin()` (`42501` nếu sai quyền → HTTP `403`), kiểm tra `status = 'active'` và `start_at > now()` (`22023` nếu vi phạm), cập nhật mềm `status = 'cancelled'`, `cancelled_at = now()`, `cancelled_by = auth.uid()`, `cancelled_by_role`, `cancel_reason`.
  - Seed 3 phòng cố định (`a`, `b`, `c`) trong `supabase/seed.sql` bằng `insert ... on conflict (id) do update`.

- [ ] **Step 4: Áp migration & seed lên Supabase Cloud, cấu hình Auth `Confirm email = ON`, và chạy lại `verify-db-contracts.mjs`**
  - Áp SQL migration + seed lên Supabase Cloud, xác nhận 3 tài khoản test (`student A`, `student B`, `admin` đã cập nhật `profiles.role = 'admin'`).
  - Run: `node scripts/verify-db-contracts.mjs`
  - Expected: PASS toàn bộ các assertion (exit code `0`), xác nhận đúng mã `409`, `403`, `400`, và chỉ 1 bản ghi `active` ở bài test đồng thời.

- [ ] **Step 5: Commit migration & contract test**
  - `git add supabase/migrations/202612020001_roombook_mvp.sql supabase/seed.sql scripts/verify-db-contracts.mjs`
  - `git commit -m "feat(db): add roombook supabase schema, rls, exclusion constraint, and rpcs"`

- **Cách kiểm tra & Bằng chứng:** Chạy `node scripts/verify-db-contracts.mjs`; lưu log console (PASS đủ các case trùng, đồng thời, 403, 400, đặt lại sau hủy) và ảnh/query kiểm tra `pg_constraint` (`EXCLUDE`) + bảng `bookings` trên Supabase Cloud.
- **Điều kiện chuyển nghiệm thu:** Script `verify-db-contracts.mjs` pass 100% trên Supabase Cloud thật; client không thể ghi trực tiếp vào `bookings` hay tự nâng quyền `admin`.

---

### Task 2: Frontend Foundation — Supabase Client, Domain Types, Timezone `Asia/Ho_Chi_Minh` & Error Mapping

- **Mục tiêu:** Thiết lập hạ tầng frontend sạch sẽ (Vitest, Supabase client fail-fast, domain types khớp schema Task 1, thư viện tính giờ chuẩn `Asia/Ho_Chi_Minh` và ánh xạ lỗi Postgres/Auth sang thông báo tiếng Việt) để mọi module UI sau tái sử dụng thống nhất.
- **AC ID:** Nền tảng dùng chung cho `AC-01`–`AC-15` (đặc biệt múi giờ `Asia/Ho_Chi_Minh` và thông báo lỗi `400`/`401`/`403`/`409`).
- **Phụ thuộc:** Task 1 (chốt chính xác tên cột bảng, view và mã lỗi RPC).
- **In / Output (Interfaces):**
  - *Consumes:* Env `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; contract SQL từ Task 1.
  - *Produces:*
    - `src/types/roombook.ts`: `UserRole = "student" | "admin"`, `BookingStatus = "active" | "cancelled"`, `AppView = "overview" | "schedule" | "my-bookings" | "display" | "learning"`, `Room`, `Profile`, `PublicBooking`, `MyBooking`, `BookingPrefill`, `MappedApiError`.
    - `src/lib/supabase.ts`: `supabase` (`SupabaseClient`).
    - `src/lib/time.ts`: `VN_TIMEZONE = "Asia/Ho_Chi_Minh"`, `OPEN_HOUR = 7`, `CLOSE_HOUR = 21`, `MAX_DURATION_HOURS = 3`, `MAX_ADVANCE_DAYS = 14`, `getTodayVnDate(now?: Date): string`, `shiftVnDate(dateStr: string, deltaDays: number): string`, `buildVnIsoTimestamp(dateStr: string, hour: number): string`, `getVnDayBounds(dateStr: string): { startIso: string; endIso: string }`, `extractVnDateAndHour(iso: string): { date: string; hour: number; minute: number }`, `isSlotInPast(dateStr: string, hour: number, now?: Date): boolean`, `isDateWithinBookingWindow(dateStr: string, now?: Date): boolean`.
    - `src/lib/errors.ts`: `mapRpcError(error: unknown): MappedApiError` (`{ status: 400 | 401 | 403 | 404 | 409 | 500; code: string; message: string }`).
- **Files:**
  - Modify: `package.json`
  - Create: `.env.example`, `vitest.config.ts`, `src/test/setup.ts`
  - Create: `src/types/roombook.ts`, `src/lib/supabase.ts`, `src/lib/time.ts`, `src/lib/errors.ts`
  - Test: `src/lib/__tests__/time.test.ts`, `src/lib/__tests__/errors.test.ts`

- [ ] **Step 1: Cài dependencies và tạo cấu hình Vitest + `.env.example`**
  - Cài `@supabase/supabase-js` (dependencies) và `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` (devDependencies); thêm `"test": "vitest run"` vào `package.json`.
  - Tạo `vitest.config.ts` (jsdom environment, setup file `src/test/setup.ts`) và `.env.example` liệt kê đủ biến env mẫu (không ghi giá trị thật).

- [ ] **Step 2: Viết failing unit tests cho `time.ts` và `errors.ts`**
  - `src/lib/__tests__/time.test.ts`:
    - **Review Focus #1:** Với `new Date("2026-12-02T17:15:00Z")` (tức `00:15` ngày `03/12/2026` giờ VN), `getTodayVnDate(now)` phải trả `"2026-12-03"` chứ không phải `"2026-12-02"`.
    - `buildVnIsoTimestamp("2026-12-03", 9)` trả `"2026-12-03T09:00:00+07:00"`.
    - `getVnDayBounds("2026-12-03")` trả `{ startIso: "2026-12-03T00:00:00+07:00", endIso: "2026-12-04T00:00:00+07:00" }`.
    - `isSlotInPast("2026-12-03", 9, new Date("2026-12-03T09:00:00+07:00"))` trả `true`; `hour = 10` trả `false`.
    - `isDateWithinBookingWindow` chấp nhận hôm nay đến `+14` ngày, từ chối hôm qua và `+15` ngày.
  - `src/lib/__tests__/errors.test.ts`:
    - Mã `23P01` → `{ status: 409, ... }` (thông báo trùng lịch).
    - Mã `42501` → `{ status: 403, ... }` (thông báo không có quyền).
    - Mã `22023` → `{ status: 400, ... }` (giữ thông báo validation cụ thể).
    - Mã `P0002` → `{ status: 404, ... }`; lỗi JWT/unauthenticated → `{ status: 401, ... }`.

- [ ] **Step 3: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì `src/lib/time.ts` và `src/lib/errors.ts` chưa tồn tại.

- [ ] **Step 4: Triển khai `src/types/roombook.ts`, `src/lib/supabase.ts`, `src/lib/time.ts`, `src/lib/errors.ts`**
  - `supabase.ts` đọc `import.meta.env.VITE_SUPABASE_URL` và `import.meta.env.VITE_SUPABASE_ANON_KEY`, ném lỗi rõ ràng nếu thiếu thay vì fallback mock.
  - `time.ts` dùng `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", ... })` để độc lập hoàn toàn với múi giờ OS/trình duyệt.
  - Đảm bảo tuân thủ `verbatimModuleSyntax` và `erasableSyntaxOnly`.

- [ ] **Step 5: Chạy unit test, lint và build kiểm chứng**
  - Run: `npm run test && npm run lint && npm run build`
  - Expected: PASS toàn bộ tests, 0 lỗi lint, TypeScript build sạch.

- [ ] **Step 6: Commit**
  - `git add package.json package-lock.json .env.example vitest.config.ts src/test/setup.ts src/types/roombook.ts src/lib/`
  - `git commit -m "feat(core): add supabase client, domain types, vn time utils, and error mapping"`

- **Cách kiểm tra & Bằng chứng:** Kết quả chạy `npm run test`, `npm run lint`, `npm run build` (0 lỗi, đặc biệt case lệch múi giờ nửa đêm UTC+7 pass).
- **Điều kiện chuyển nghiệm thu:** Tất cả unit test nền tảng pass, build & lint xanh, không có bất kỳ dữ liệu giả/fallback nào trong `supabase.ts`.

---

### Task 3: Auth Module (`Confirm email = ON`, `/auth/callback`, Role Profile & Auth Modal)

- **Mục tiêu:** Triển khai đầy đủ luồng đăng ký (bắt buộc xác nhận email), xác nhận callback `/auth/callback`, đăng nhập, đăng xuất và tải vai trò `student`/`admin` từ `profiles`, gắn gọn vào thanh Header RoomBook hiện có.
- **AC ID:** `AC-14` (và tiền đề xác thực thật cho `AC-01`, `AC-09`, `AC-11`, `AC-12`).
- **Phụ thuộc:** Task 1 (bảng `profiles` + trigger + Auth `Confirm email = ON`), Task 2 (`supabase.ts`, `roombook.ts`, `errors.ts`).
- **In / Output (Interfaces):**
  - *Consumes:* `supabase`, `Profile`, `UserRole`, `mapRpcError`.
  - *Produces:*
    - `src/services/authService.ts`: `signUpWithEmail(input: { email: string; password: string; fullName: string }): Promise<{ needsEmailConfirmation: boolean }>`, `signInWithEmail(email: string, password: string): Promise<Profile>`, `signOut(): Promise<void>`, `getCurrentProfile(): Promise<Profile | null>`, `handleAuthCallbackUrl(url: string): Promise<{ ok: boolean; errorMessage?: string }>`.
    - `src/hooks/useAuth.ts`: `useAuth()` trả `{ user, profile, role, isAuthenticated, isAdmin, loading, signIn, signUp, signOut, refreshProfile }`.
    - `src/components/AuthModal.tsx`: `<AuthModal open onClose onSignedIn initialMode? contextMessage? />`.
    - `src/components/AuthCallbackView.tsx`: `<AuthCallbackView onDone />`.
- **Files:**
  - Create: `src/services/authService.ts`, `src/hooks/useAuth.ts`, `src/components/AuthModal.tsx`, `src/components/AuthCallbackView.tsx`
  - Modify: `src/App.tsx`, `src/App.css`
  - Test: `src/components/__tests__/AuthModal.test.tsx`, `src/components/__tests__/AuthCallbackView.test.tsx`

- [ ] **Step 1: Viết failing tests cho `AuthModal` và `AuthCallbackView`**
  - `AuthModal.test.tsx`:
    - Đăng ký thành công với `needsEmailConfirmation = true` → hiển thị thông báo "Kiểm tra email để xác nhận tài khoản", không gọi `onSignedIn`.
    - Đăng nhập bằng tài khoản chưa xác nhận email → hiển thị lỗi rõ ràng yêu cầu xác nhận email trước.
    - Đăng nhập hợp lệ → gọi `onSignedIn(profile)` và đóng modal.
    - Nhấn phím `Escape` đóng modal.
  - `AuthCallbackView.test.tsx`:
    - **Review Focus #2:** Callback chứa `error_description` / link hết hạn hoặc thiếu `code` → không treo loading, hiển thị thông báo lỗi link hết hạn/không hợp lệ + nút "Quay lại đăng nhập".
    - Callback hợp lệ → đổi session thành công và gọi `onDone`.

- [ ] **Step 2: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì component chưa tồn tại.

- [ ] **Step 3: Triển khai `authService.ts`, `useAuth.ts`, `AuthModal.tsx`, `AuthCallbackView.tsx` và gắn vào `App.tsx` / `App.css`**
  - `signUpWithEmail` truyền `options: { emailRedirectTo: `${window.location.origin}/auth/callback`, data: { full_name: fullName } }`.
  - `App.tsx` nhận diện `window.location.pathname === "/auth/callback"` để render `<AuthCallbackView />`; thay nút avatar tĩnh `RB` trên Header bằng nút `Đăng nhập` (khi chưa đăng nhập) hoặc chip hiển thị tên + badge `Admin` (nếu là admin) + nút `Đăng xuất`, giữ nguyên chiều cao và thẩm mỹ `.rb-header`.
  - Hỗ trợ `pendingAction` (ví dụ lưu `BookingPrefill`) để sau khi đăng nhập tài khoản đã xác nhận, tự mở tiếp bước đặt phòng.

- [ ] **Step 4: Chạy test, lint, build và kiểm thử thủ công trên Supabase Cloud thật**
  - Run: `npm run test && npm run lint && npm run build`
  - Expected: PASS. Sau đó chạy `npm run dev` kiểm tra trực tiếp: đăng ký 1 tài khoản mới → nhận trạng thái yêu cầu xác nhận email → chưa đăng nhập được → mở link email về `http://localhost:5173/auth/callback` → đăng nhập thành công với `role = 'student'`.

- [ ] **Step 5: Commit**
  - `git add src/services/authService.ts src/hooks/useAuth.ts src/components/AuthModal.tsx src/components/AuthCallbackView.tsx src/components/__tests__/ src/App.tsx src/App.css`
  - `git commit -m "feat(auth): add email-confirmed supabase auth, callback view, and header controls"`

- **Cách kiểm tra & Bằng chứng:** Output `npm run test` + ảnh chụp trạng thái "Kiểm tra email", trang `/auth/callback`, Header sau đăng nhập (`student` và `admin`) và dòng tương ứng trong bảng `profiles` trên Supabase.
- **Điều kiện chuyển nghiệm thu:** `AC-14` đạt trên môi trường local nối Supabase Cloud; tài khoản chưa xác nhận không vào được trạng thái đăng nhập; lỗi callback hết hạn xử lý sạch.

---

### Task 4: Live Schedule View (`Lịch phòng` — Dữ liệu thật, Chọn ngày, Lọc phòng, Bảng `07:00–21:00`)

- **Mục tiêu:** Thay toàn bộ lịch mẫu tĩnh `02/12/2026` bằng dữ liệu thật từ Supabase (`rooms` + `public_active_bookings`), bổ sung bộ chọn ngày (`Asia/Ho_Chi_Minh`), mở rộng lưới bảng thành 14 khung giờ chẵn `07:00–21:00` và giữ nguyên thiết kế `rb-table-card`.
- **AC ID:** `AC-02`, `AC-03` (và nền tảng hiển thị cho `AC-01`, `AC-05`, `AC-06`).
- **Phụ thuộc:** Task 1 (`rooms`, `public_active_bookings`), Task 2 (`time.ts`, `errors.ts`), Task 3 (`useAuth` để đồng bộ `is_mine`).
- **In / Output (Interfaces):**
  - *Consumes:* `supabase`, `Room`, `PublicBooking`, `getTodayVnDate`, `shiftVnDate`, `getVnDayBounds`, `extractVnDateAndHour`, `isSlotInPast`, `BookingPrefill`.
  - *Produces:*
    - `src/services/scheduleService.ts`: `fetchRooms(): Promise<Room[]>`, `fetchPublicBookingsByDate(dateStr: string, roomId?: string): Promise<PublicBooking[]>`.
    - `src/components/ScheduleView.tsx`: `<ScheduleView rooms selectedRoom onSelectRoom selectedDate onSelectDate refreshSignal onRequestBook={(prefill: BookingPrefill) => void} />`.
- **Files:**
  - Create: `src/services/scheduleService.ts`, `src/components/ScheduleView.tsx`
  - Modify: `src/App.tsx`, `src/App.css`
  - Test: `src/components/__tests__/ScheduleView.test.tsx`

- [ ] **Step 1: Viết failing tests cho `ScheduleView`**
  - `ScheduleView.test.tsx`:
    - Hiển thị đủ 14 cột giờ `07:00` đến `20:00` và đủ 3 phòng khi `selectedRoom = "all"`.
    - Lọc theo Phòng A chỉ hiển thị hàng Phòng A và gọi `fetchPublicBookingsByDate(selectedDate, "a")`.
    - **Review Focus #3:** Một booking `09:00–12:00` (3 giờ) của Phòng A được render đúng 1 ô `<td colSpan={3}>` hiển thị `09:00–12:00`, tổng số ô trên hàng vẫn khớp đúng 14 cột giờ (không bị đẩy lệch sang cột `13:00`).
    - Booking có `is_mine = true` hiển thị nhãn `Của tôi`; không render bất kỳ email/UID nào.
    - Ô trống ở tương lai cho phép bấm và gọi `onRequestBook({ roomId, date, startHour })`; ô đã qua giờ bị disable.
    - Hiển thị đúng 3 trạng thái `loading`, `error` (kèm nút `Thử lại`) và `empty` (ngày chưa có lịch nào).

- [ ] **Step 2: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì `ScheduleView` chưa tồn tại.

- [ ] **Step 3: Triển khai `scheduleService.ts`, `ScheduleView.tsx` và tích hợp vào `App.tsx` / `App.css`**
  - `fetchPublicBookingsByDate` truy vấn `public_active_bookings` với `lt("start_at", endIso)` và `gt("end_at", startIso)` (lọc thêm `eq("room_id", roomId)` khi `roomId !== "all"`), sắp xếp theo `start_at`.
  - Loại bỏ việc sử dụng mảng `bookings` mẫu trong `src/data.ts` khỏi `App.tsx` (giữ `features` cho phần giới thiệu; đồng bộ thông tin 3 phòng từ Supabase cho `Lịch phòng` và thẻ phòng nổi bật trên `Tổng quan`, bỏ phụ đề lịch mẫu cố định).
  - Thêm style `.rb-table-wrap` cuộn ngang mượt và cột `<th scope="row">` sticky bên trái để hiển thị tốt ở `375px`.

- [ ] **Step 4: Chạy test, lint, build và kiểm tra reload trên trình duyệt**
  - Run: `npm run test && npm run lint && npm run build`
  - Expected: PASS; mở `npm run dev` kiểm tra Network tab gọi thật tới `/rest/v1/rooms` và `/rest/v1/public_active_bookings`, đổi ngày/lọc phòng và F5 reload giữ đúng dữ liệu từ DB.

- [ ] **Step 5: Commit**
  - `git add src/services/scheduleService.ts src/components/ScheduleView.tsx src/components/__tests__/ScheduleView.test.tsx src/App.tsx src/App.css`
  - `git commit -m "feat(schedule): connect live supabase room schedule with date picker and 07-21h grid"`

- **Cách kiểm tra & Bằng chứng:** Kết quả `npm run test` + chụp Network tab gọi Supabase `rooms` và `public_active_bookings`, ảnh giao diện `Lịch phòng` desktop & mobile `375px` sau khi reload.
- **Điều kiện chuyển nghiệm thu:** `AC-02` (phần đọc lại từ API), `AC-03` đạt; không còn sử dụng `bookings` hằng số của `src/data.ts` ở bất kỳ view chạy thật nào.

---

### Task 5: Booking Modal & Conflict-Safe Creation (`Đặt phòng` & `Chống trùng`)

- **Mục tiêu:** Triển khai Modal đặt phòng mở trực tiếp khi bấm ô trống hoặc nút `Đặt phòng ngay`, kết nối RPC `create_booking`, xử lý đầy đủ lỗi validation (`400`) và xung đột (`409`), chặn gửi đúp và tự làm mới lịch thật ngay sau khi lưu.
- **AC ID:** `AC-01`, `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08` (end-to-end UI → RPC → DB).
- **Phụ thuộc:** Task 1 (`create_booking`), Task 2 (`time.ts`, `errors.ts`), Task 3 (`AuthModal` & luồng đăng nhập giữ ngữ cảnh), Task 4 (`ScheduleView`).
- **In / Output (Interfaces):**
  - *Consumes:* `supabase`, `Room`, `BookingPrefill`, `buildVnIsoTimestamp`, `mapRpcError`, `useAuth`, `ScheduleView`.
  - *Produces:*
    - `src/services/bookingService.ts`: `createBooking(input: { roomId: string; date: string; startHour: number; endHour: number; title: string }): Promise<MyBooking>`.
    - `src/components/BookingModal.tsx`: `<BookingModal open rooms prefill onClose onCreated={(booking: MyBooking) => void} />`.
- **Files:**
  - Create: `src/services/bookingService.ts`, `src/components/BookingModal.tsx`
  - Modify: `src/components/ScheduleView.tsx`, `src/App.tsx`, `src/App.css`
  - Test: `src/components/__tests__/BookingModal.test.tsx`

- [ ] **Step 1: Viết failing tests cho `BookingModal`**
  - `BookingModal.test.tsx`:
    - Nhận `prefill = { roomId: "a", date: "2026-12-03", startHour: 9 }` → tự điền sẵn Phòng A, ngày `2026-12-03`, giờ bắt đầu `09:00`, giờ kết thúc mặc định `10:00` (chỉ cho chọn tối đa 3 tiếng và không vượt `21:00`).
    - Submit hợp lệ → gọi `createBooking` với đúng tham số, gọi `onCreated`, đóng modal.
    - Khi `createBooking` trả lỗi `409` (trùng lịch) hoặc `400` (dữ liệu sai / giờ vừa qua quá khứ) → giữ nguyên modal mở, hiển thị đúng thông báo lỗi tiếng Việt, không gọi `onCreated`.
    - **Review Focus #4:** Khi promise `createBooking` đang pending, nút submit ở trạng thái `disabled` và bấm lần 2 không kích hoạt thêm lời gọi `createBooking`.
    - Nhấn phím `Escape` đóng modal khi không đang gửi.

- [ ] **Step 2: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì `bookingService.ts` / `BookingModal.tsx` chưa tồn tại.

- [ ] **Step 3: Triển khai `bookingService.ts`, `BookingModal.tsx` và nối luồng trên `ScheduleView.tsx` & `App.tsx`**
  - `createBooking` dựng `p_start_at = buildVnIsoTimestamp(date, startHour)` và `p_end_at = buildVnIsoTimestamp(date, endHour)`, gọi `supabase.rpc("create_booking", ...)`, ném `mapRpcError(error)` nếu thất bại.
  - Trên `App.tsx`: bấm ô trống hoặc nút `Đặt phòng ngay` khi chưa đăng nhập → lưu `pendingPrefill` và mở `AuthModal`; ngay khi đăng nhập thành công → mở `BookingModal` với đúng `pendingPrefill`.
  - Sau `onCreated` → tăng `refreshSignal` để `ScheduleView` tải lại từ Supabase (không chỉ push tạm vào state mà không đọc lại DB) và hiển thị thông báo thành công `.rb-notice`.

- [ ] **Step 4: Chạy test, lint, build và kiểm thử end-to-end với Supabase Cloud**
  - Run: `npm run test && npm run lint && npm run build`
  - Kiểm thử trực tiếp trên trình duyệt: tạo lịch hợp lệ (`AC-01`), F5 reload vẫn còn (`AC-02`), thử đặt trùng (`AC-04` hiện thông báo `409`), đặt liền kề (`AC-05`), đặt khác phòng cùng giờ (`AC-06`).

- [ ] **Step 5: Commit**
  - `git add src/services/bookingService.ts src/components/BookingModal.tsx src/components/__tests__/BookingModal.test.tsx src/components/ScheduleView.tsx src/App.tsx src/App.css`
  - `git commit -m "feat(booking): add booking modal and supabase create_booking rpc integration"`

- **Cách kiểm tra & Bằng chứng:** Kết quả `npm run test`, chụp Network response `create_booking` (200/201 khi hợp lệ và 409 khi trùng), ảnh UI modal báo lỗi trùng + bảng lịch sau reload.
- **Điều kiện chuyển nghiệm thu:** `AC-01`, `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08` đạt hoàn chỉnh end-to-end; reload xác nhận persistence từ Supabase.

---

### Task 6: My Bookings, Soft-Cancel & Admin Management (`Lịch của tôi`, `Hủy mềm` & `Quyền sở hữu`)

- **Mục tiêu:** Xây dựng tab `Lịch của tôi` cho phép sinh viên xem lịch `Đang hoạt động` / `Đã hủy` và hủy mềm lịch của mình; đồng thời cung cấp tab phụ `Quản lý tất cả lịch` cho vai trò `admin` (hủy mọi lịch `active` kèm `cancel_reason` tùy chọn) với bảo vệ quyền tuyệt đối phía server.
- **AC ID:** `AC-09`, `AC-10`, `AC-11`, `AC-12`.
- **Phụ thuộc:** Task 1 (`cancel_booking`, RLS `bookings`), Task 3 (`useAuth`), Task 5 (`bookingService.ts`).
- **In / Output (Interfaces):**
  - *Consumes:* `supabase`, `MyBooking`, `Room`, `useAuth`, `mapRpcError`, `isSlotInPast`.
  - *Produces:*
    - Mở rộng `src/services/bookingService.ts`: `fetchMyBookings(statusFilter: "all" | "active" | "cancelled"): Promise<MyBooking[]>`, `fetchAllBookingsForAdmin(filters: { date?: string; roomId?: string; status: "all" | "active" | "cancelled" }): Promise<MyBooking[]>`, `cancelBooking(bookingId: string, reason?: string): Promise<MyBooking>`.
    - `src/components/MyBookingsView.tsx`: `<MyBookingsView rooms isAdmin onBookingChanged={() => void} />`.
- **Files:**
  - Modify: `src/services/bookingService.ts`
  - Create: `src/components/MyBookingsView.tsx`
  - Modify: `src/App.tsx`, `src/App.css`
  - Test: `src/components/__tests__/MyBookingsView.test.tsx`

- [ ] **Step 1: Viết failing tests cho `MyBookingsView`**
  - `MyBookingsView.test.tsx`:
    - Vai trò `student` chỉ thấy danh sách lịch của mình, KHÔNG thấy tab `Quản lý tất cả lịch`.
    - Lọc `Đang hoạt động` / `Đã hủy` / `Tất cả` hiển thị đúng tập bản ghi; bản ghi có `cancelled_by_role = "admin"` hiển thị rõ nhãn `Đã hủy bởi Admin` và `cancel_reason`.
    - Bấm Hủy mở bước xác nhận → xác nhận gọi `cancelBooking(id)` và gọi `onBookingChanged`.
    - Vai trò `admin` chuyển sang tab `Quản lý tất cả lịch` → có ô nhập `Lý do hủy (tùy chọn)` và truyền `reason` vào `cancelBooking(id, reason)`.
    - **Review Focus #5:** Khi `cancelBooking` bị server từ chối (`400` quá giờ bắt đầu hoặc `403` sai quyền trên tab cũ) → hiển thị thông báo lỗi rõ và tự tải lại danh sách mới nhất thay vì đánh dấu đã hủy ở UI.

- [ ] **Step 2: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì `MyBookingsView` và hàm `cancelBooking` chưa tồn tại.

- [ ] **Step 3: Triển khai `bookingService.ts` (phần đọc & hủy), `MyBookingsView.tsx` và gắn tab `Lịch của tôi` vào `App.tsx` / `App.css`**
  - Thêm tab `Lịch của tôi` trên Header `App.tsx`; nếu khách chưa đăng nhập bấm vào sẽ hiện thẻ yêu cầu đăng nhập gọn gàng + nút mở `AuthModal`.
  - Chỉ hiển thị nút Hủy cho lịch có `status === "active"` và chưa quá giờ bắt đầu; sau khi hủy thành công, kích hoạt `onBookingChanged` để đồng bộ `ScheduleView` (khung giờ mở lại ngay cho `AC-10`).

- [ ] **Step 4: Chạy test, lint, build và kiểm thử 2 tài khoản (`student A/B` + `admin`) trên Supabase Cloud**
  - Run: `npm run test && npm run lint && npm run build`
  - Kiểm thử thật: `A` hủy lịch của mình (`AC-09`) → F5 vẫn là `Đã hủy` → đặt lại đúng khung giờ đó (`AC-10`); dùng token của `B` gọi trực tiếp `cancel_booking` lên lịch của `A` (`AC-11` nhận `403`, DB không đổi); `admin` hủy lịch của `A` kèm lý do (`AC-12`) → `A` đăng nhập thấy `Đã hủy bởi Admin` + lý do.

- [ ] **Step 5: Commit**
  - `git add src/services/bookingService.ts src/components/MyBookingsView.tsx src/components/__tests__/MyBookingsView.test.tsx src/App.tsx src/App.css`
  - `git commit -m "feat(my-bookings): add my bookings, soft cancel, and admin management view"`

- **Cách kiểm tra & Bằng chứng:** Kết quả `npm run test`, chụp ảnh màn hình `Lịch của tôi` (trước/sau hủy và khi bị Admin hủy), Network response `403` cho `AC-11`, và bảng `bookings` xác nhận dòng `cancelled` còn lưu lịch sử song song dòng `active` đặt lại.
- **Điều kiện chuyển nghiệm thu:** `AC-09`, `AC-10`, `AC-11`, `AC-12` đạt 100% cả trên UI lẫn kiểm tra trực tiếp RPC.

---

### Task 7: Public Room Display Mode (`Display` công khai thời gian thực)

- **Mục tiêu:** Xây dựng màn hình bảng tin công khai `Display` (truy cập trực tiếp qua tab hoặc URL `/display` không cần đăng nhập), hiển thị đồng hồ `Asia/Ho_Chi_Minh`, trạng thái hiện tại (`Đang trống` / `Đang sử dụng` / `Ngoài giờ hoạt động`), tối đa 3 lịch sắp tới hôm nay của 3 phòng, tự làm mới mỗi 30 giây và tuyệt đối không lộ thông tin cá nhân.
- **AC ID:** `AC-13`.
- **Phụ thuộc:** Task 1 (`public_active_bookings`), Task 2 (`time.ts`), Task 4 (`scheduleService.ts`).
- **In / Output (Interfaces):**
  - *Consumes:* `Room`, `PublicBooking`, `fetchRooms`, `fetchPublicBookingsByDate`, `getTodayVnDate`, `extractVnDateAndHour`.
  - *Produces:*
    - `src/lib/displayStatus.ts`: `RoomLiveState = "occupied" | "available" | "closed"`, `RoomDisplaySummary`, `computeRoomDisplayStatus(room: Room, dayBookings: PublicBooking[], now: Date): RoomDisplaySummary`.
    - `src/components/DisplayView.tsx`: `<DisplayView rooms />`.
- **Files:**
  - Create: `src/lib/displayStatus.ts`, `src/components/DisplayView.tsx`
  - Modify: `src/App.tsx`, `src/App.css`
  - Test: `src/lib/__tests__/displayStatus.test.ts`, `src/components/__tests__/DisplayView.test.tsx`

- [ ] **Step 1: Viết failing tests cho `displayStatus.ts` và `DisplayView.tsx`**
  - `displayStatus.test.ts`:
    - **Review Focus #3:** Với booking `09:00–12:00` và `now = 2026-12-03T10:30:00+07:00`, trả `state: "occupied"`, `currentBooking` đúng booking đó, `remainingMinutes: 90`.
    - Tại đúng mốc biên `now = 2026-12-03T12:00:00+07:00` (khoảng `[start, end)`), phòng chuyển sang `state: "available"` (không còn bị coi là bận) và hiện lịch kế tiếp nếu có hoặc `"Trống đến hết ngày (21:00)"`.
    - Khi `now = 2026-12-03T21:30:00+07:00` hoặc `06:15:00+07:00` → trả `state: "closed"` (`Ngoài giờ hoạt động`).
    - Giới hạn danh sách `upcomingBookings` tối đa 3 mục kế tiếp trong ngày.
  - `DisplayView.test.tsx`:
    - Render đủ 3 thẻ phòng khi chưa đăng nhập, hiển thị đúng badge trạng thái, không render email/UID, bấm nút làm mới gọi lại `fetchPublicBookingsByDate`, và timer 30 giây tự động gọi refresh (dùng `vi.useFakeTimers()`).

- [ ] **Step 2: Chạy test xác nhận fail**
  - Run: `npm run test`
  - Expected: FAIL vì `displayStatus.ts` và `DisplayView.tsx` chưa tồn tại.

- [ ] **Step 3: Triển khai `displayStatus.ts`, `DisplayView.tsx` và nối route `/display` vào `App.tsx` / `App.css`**
  - Thêm tab `Display` trên Header và nhận diện `window.location.pathname === "/display"` (cập nhật URL sạch qua `window.history.pushState` khi chuyển view chính để mở trực tiếp `/display` hoạt động mượt).
  - Thêm nút bật/tắt chế độ toàn màn hình (`Fullscreen API` có fallback ẩn header gọn sạch nếu trình duyệt chặn).

- [ ] **Step 4: Chạy test, lint, build và kiểm tra ẩn danh (Incognito)**
  - Run: `npm run test && npm run lint && npm run build`
  - Mở `http://localhost:5173/display` ở cửa sổ ẩn danh (chưa đăng nhập), xác nhận hiển thị đúng trạng thái 3 phòng, kiểm tra Network response chỉ có các trường công khai, không có email/UID.

- [ ] **Step 5: Commit**
  - `git add src/lib/displayStatus.ts src/components/DisplayView.tsx src/lib/__tests__/displayStatus.test.ts src/components/__tests__/DisplayView.test.tsx src/App.tsx src/App.css`
  - `git commit -m "feat(display): add public real-time room status display view"`

- **Cách kiểm tra & Bằng chứng:** Kết quả `npm run test` + ảnh chụp màn `/display` ở chế độ ẩn danh (chưa đăng nhập) + ảnh payload Network của `public_active_bookings` chứng minh không lộ PII.
- **Điều kiện chuyển nghiệm thu:** `AC-13` đạt; tự refresh 30 giây hoạt động ổn định, không rò rỉ dữ liệu cá nhân, không vỡ layout ở `375px`.

---

### Task 8: Vercel Deployment, End-to-End Acceptance Verification (`AC-01`–`AC-15`) & Evidence Package

- **Mục tiêu:** Đưa bản build RoomBook lên Vercel kết nối Supabase Cloud thật, cấu hình SPA rewrite & Auth Redirect URLs cho domain production, thực thi kiểm chứng toàn bộ `AC-01`–`AC-15` (kể cả responsive `375px`) và xuất hồ sơ bằng chứng nghiệm thu hoàn chỉnh.
- **AC ID:** `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-07`, `AC-08`, `AC-09`, `AC-10`, `AC-11`, `AC-12`, `AC-13`, `AC-14`, `AC-15`.
- **Phụ thuộc:** Hoàn tất Task 1–7; quyền tài khoản Vercel (deploy + env vars) và quyền Supabase Cloud Dashboard (cập nhật `Site URL` & `Redirect URLs`).
- **In / Output (Interfaces):**
  - *Consumes:* Toàn bộ codebase React/Vite đã qua test/build ở Task 1–7 + Supabase Cloud project đã áp migration.
  - *Produces:*
    - `vercel.json` (SPA rewrite `/(.*) -> /index.html`).
    - URL production công khai trên Vercel (`https://<roombook-app>.vercel.app`).
    - `docs/superpowers/verification/2026-12-02-mvp-evidence.md` (Evidence Index đủ 15 AC kèm lệnh, output, Network/DB evidence và kiểm tra `375px`).
    - Cập nhật `README.md` (hướng dẫn env, chạy local, test, deploy).
- **Files:**
  - Create: `vercel.json`
  - Create: `docs/superpowers/verification/2026-12-02-mvp-evidence.md`
  - Modify: `README.md`

- [ ] **Step 1: Tạo `vercel.json` và cập nhật `README.md`**
  - Cấu hình `vercel.json` với `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]` để reload trực tiếp `/display` và `/auth/callback` trên Vercel không bị 404.
  - Cập nhật `README.md` ghi rõ các lệnh `npm run dev`, `npm run test`, `npm run lint`, `npm run build`, biến môi trường cần thiết theo `.env.example`, và quy trình áp migration Supabase + deploy Vercel.

- [ ] **Step 2: Kiểm tra build production sạch trước khi deploy**
  - Run: `npm run test && npm run lint && npm run build`
  - Expected: PASS 100%, thư mục `dist/` sinh ra không lỗi, không có secret hardcode trong `dist/`.

- [ ] **Step 3: Deploy lên Vercel & đồng bộ Supabase Auth Redirect URLs**
  - Cấu hình `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trên Vercel, deploy bản production.
  - Trên Supabase Cloud Dashboard → **Authentication → URL Configuration**: cập nhật `Site URL` và thêm `https://<domain>.vercel.app/auth/callback` vào `Redirect URLs`.

- [ ] **Step 4: Chạy trọn bộ kịch bản nghiệm thu `AC-01`–`AC-15` trên URL Vercel thật**
  - Chạy lại `node scripts/verify-db-contracts.mjs` xác nhận tầng DB/RPC/đồng thời (`AC-04`–`AC-12`).
  - Kiểm thử trực tiếp trên URL Vercel công khai (cửa sổ thường + cửa sổ ẩn danh + viewport `375px` mobile):
    - Đăng ký + bấm link xác nhận email về `https://<domain>.vercel.app/auth/callback` (`AC-14`).
    - Tạo lịch, F5 reload giữ dữ liệu, lọc phòng/ngày (`AC-01`, `AC-02`, `AC-03`).
    - Thử trùng lịch, liền kề, khác phòng, dữ liệu sai (`AC-04`, `AC-05`, `AC-06`, `AC-07`).
    - Hủy lịch của mình, đặt lại khung vừa hủy, kiểm tra từ chối hủy chéo `403`, Admin hủy lịch kèm lý do (`AC-09`, `AC-10`, `AC-11`, `AC-12`).
    - Mở trực tiếp `https://<domain>.vercel.app/display` khi chưa đăng nhập và reload F5 không 404 (`AC-13`, `AC-15`).
    - Kiểm tra `375px` trên cả 4 màn hình (`Tổng quan`, `Lịch phòng`, `Lịch của tôi`, `Display`) không vỡ ngang.

- [ ] **Step 5: Ghi hồ sơ bằng chứng `docs/superpowers/verification/2026-12-02-mvp-evidence.md` và commit**
  - Ghi đầy đủ bảng Evidence Index cho từng AC (`AC-01`–`AC-15`): Input/thao tác, kết quả mong đợi, quan sát thực tế, bằng chứng (URL deploy, SHA commit, log lệnh, Network status, DB state), trạng thái Đạt/Chưa đạt, danh sách lỗi tồn (nếu có).
  - `git add vercel.json README.md docs/superpowers/verification/2026-12-02-mvp-evidence.md`
  - `git commit -m "chore(deploy): add vercel spa config, docs, and mvp acceptance evidence"`

- **Cách kiểm tra & Bằng chứng:** URL Vercel truy cập công khai, file `docs/superpowers/verification/2026-12-02-mvp-evidence.md` điền đủ 15/15 AC có bằng chứng thực thi thật (không ghi "đạt" nếu chưa chạy), output cuối của `npm run test && npm run lint && npm run build` và `node scripts/verify-db-contracts.mjs`.
- **Điều kiện chuyển nghiệm thu:** Toàn bộ `AC-01`–`AC-15` đều đạt trên bản deploy thật nối Supabase Cloud, không có lỗi console/CORS, không lộ bí mật trong repo/client bundle, vượt qua kiểm tra responsive `375px`.
