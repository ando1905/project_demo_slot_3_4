# RoomBook MVP — Hồ sơ Bằng chứng Nghiệm thu (Evidence Index)

- **Nhánh:** `feat/roombook-mvp`
- **Ngày tạo:** 02/12/2026
- **Spec đối chiếu:** `docs/superpowers/specs/2026-12-02-roombook-mvp-design.md`
- **Plan đối chiếu:** `docs/superpowers/plans/2026-12-02-roombook-mvp.md`

> [!IMPORTANT]
> Chỉ đánh dấu **Đạt** cho các mục đã thực sự chạy và có bằng chứng trong môi trường tương ứng. Các mục phụ thuộc **Supabase Cloud** và **Vercel Production URL** được ghi rõ **Chưa chạy (chờ cấu hình Supabase Cloud & Vercel)** cho đến khi người dùng cung cấp/áp migration và deploy.

## 1. Kiểm chứng tự động tại máy local (Đã chạy)

| Hạng mục | Lệnh chạy | Kết quả quan sát | Trạng thái |
|---|---|---|---|
| Unit & Component Tests | `npm run test` | `10 passed (10)`, `37 passed (37)` (đã phủ 5 Review Focus + 4 regression tests từ lượt code review độc lập) | Đạt (Local) |
| Linter | `npm run lint` | `0 errors` (`oxlint`) | Đạt (Local) |
| TypeScript & Production Build | `npm run build` | `tsc -b && vite build` exit 0 (`dist/` tạo sạch) | Đạt (Local) |
| Cú pháp DB Contract Script | `node --check scripts/verify-db-contracts.mjs` | Exit 0 (chưa chạy live vì chưa cấu hình env Supabase Cloud) | Chờ Supabase Cloud |

## 2. Bảng đối chiếu AC-01 đến AC-15 (Live Supabase Cloud + Vercel)

| AC ID | Kịch bản nghiệm thu | Đã phủ Unit/Contract Code | Trạng thái Live E2E | Bằng chứng cần đính kèm sau khi nối Cloud |
|---|---|---|---|---|
| AC-01 | Tạo lịch hợp lệ (`student A`, Phòng A, `09:00–11:00`) | `BookingModal.test.tsx`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh UI + Network `create_booking` + dòng DB |
| AC-02 | F5 Reload đọc lại lịch đã lưu từ Supabase | `ScheduleView.test.tsx` | Chưa chạy (chờ Supabase Cloud) | Network `/rest/v1/public_active_bookings` + ảnh UI sau F5 |
| AC-03 | Lọc theo phòng & chọn ngày khác | `ScheduleView.test.tsx` | Chưa chạy (chờ Supabase Cloud) | Ảnh UI lọc Phòng A & đổi ngày |
| AC-04 | Đặt trùng hoàn toàn / một phần / bao chứa → `409` | `BookingModal.test.tsx`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Network `409` (`23P01`) + ảnh Modal báo lỗi + DB không đổi |
| AC-05 | Hai lịch liền kề (`09:00–10:00`, `10:00–11:00`) được phép | `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh 2 block cạnh nhau + 2 dòng DB |
| AC-06 | Khác phòng cùng giờ được phép | `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh 2 phòng cùng giờ + 2 dòng DB |
| AC-07 | Dữ liệu sai (lẻ phút `09:30`, `start >= end`, `> 3h`, quá khứ, thiếu mục đích) → `400` | `errors.test.ts`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Log `verify-db-contracts.mjs` `400`/`22023` + ảnh UI |
| AC-08 | Hai request song song cùng phòng/giờ → 1 thành công, 1 `409` | `verify-db-contracts.mjs` (`Promise.all`) | Chưa chạy (chờ Supabase Cloud) | Log `verify-db-contracts.mjs` `[200, 409]` + 1 dòng DB `active` |
| AC-09 | `student A` tự hủy mềm lịch của mình | `MyBookingsView.test.tsx`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh `Lịch của tôi` trạng thái `Đã hủy` sau F5 + dòng DB |
| AC-10 | Đặt lại đúng khung giờ vừa hủy | `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh đặt lại thành công + DB có 1 `cancelled` và 1 `active` |
| AC-11 | `student B` gọi trực tiếp `cancel_booking` lịch `A` → `403` | `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Log HTTP `403` (`42501`) + bản ghi `A` giữ nguyên `active` |
| AC-12 | `admin` hủy lịch `A` kèm lý do tùy chọn | `MyBookingsView.test.tsx`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh `A` thấy `Đã hủy bởi Admin` + lý do + DB |
| AC-13 | Màn hình `/display` công khai ẩn danh, tự refresh 30s, không lộ PII | `displayStatus.test.ts`, `DisplayView.test.tsx`, `verify-db-contracts.mjs` | Chưa chạy (chờ Supabase Cloud) | Ảnh `/display` ẩn danh + payload không có `email`/`user_id` |
| AC-14 | Đăng ký mới + xác nhận email (`Confirm email = ON`) qua `/auth/callback` | `AuthModal.test.tsx`, `AuthCallbackView.test.tsx` | Chưa chạy (chờ Supabase Cloud & Vercel) | Ảnh màn hình chờ xác nhận + callback thành công + dòng `profiles` |
| AC-15 | Deploy công khai Vercel + responsive `375px` + không 404 khi F5 `/display` & `/auth/callback` | `vercel.json` | Chưa chạy (chờ Vercel) | URL Vercel + ảnh `375px` 4 màn hình + Network HTTP 200 |
