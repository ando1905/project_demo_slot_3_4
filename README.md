# RoomBook MVP — React + TypeScript + Vite + Supabase Cloud + Vercel

Ứng dụng đặt phòng học nhóm cho sinh viên, phát triển trên nền giao diện RoomBook starter với 8 module: Auth 2 vai trò (`student`/`admin`, bật `Confirm email = ON`), Xem lịch trực tiếp (`07:00–21:00`, `Asia/Ho_Chi_Minh`), Đặt phòng qua Modal, Chống trùng & Đồng thời nguyên tử ở PostgreSQL (`EXCLUDE USING gist`), Lịch của tôi, Hủy mềm & Quản lý Admin, Display công khai (`/display`), và cấu hình Deploy Vercel.

## 1. Chuẩn bị Supabase Cloud

1. Mở **SQL Editor** trên Supabase Cloud project của nhóm.
2. Chạy lần lượt:
   - `supabase/migrations/202612020001_roombook_mvp.sql`
   - `supabase/seed.sql`
3. Vào **Authentication → Providers → Email**: bật **Confirm email = ON**.
4. Vào **Authentication → URL Configuration**:
   - Thêm `http://localhost:5173/auth/callback`
   - Sau khi deploy Vercel, thêm `https://<domain-cua-ban>.vercel.app/auth/callback` và cập nhật **Site URL**.
5. Tạo/xác nhận 3 tài khoản test (`student A`, `student B`, `admin`), và cấp quyền Admin trực tiếp qua SQL:
   ```sql
   update public.profiles set role = 'admin' where id = '<ADMIN_AUTH_USER_UUID>';
   ```

## 2. Chạy trên máy local

Tạo file `.env.local` dựa theo `.env.example` (chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, tuyệt đối không commit `.env.local` hay `service_role` key):

```powershell
npm install
npm run dev
```

### Các lệnh kiểm tra

- `npm run test` — chạy bộ unit/component tests (Vitest + React Testing Library).
- `npm run lint` — kiểm tra lint bằng Oxlint.
- `npm run build` — kiểm tra TypeScript (`tsc -b`) và build production (`dist/`).
- `node scripts/verify-db-contracts.mjs` — kiểm thử trực tiếp hợp đồng DB/RLS/RPC/đồng thời trên Supabase Cloud (đọc các biến env test không có prefix `VITE_`, xem `.env.example`).

## 3. Deploy lên Vercel

1. Import repo lên Vercel (hoặc dùng Vercel CLI).
2. Cấu hình Environment Variables trên Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. File `vercel.json` đã cấu hình SPA rewrite (`/(.*) -> /index.html`) để reload trực tiếp `/display` và `/auth/callback` không bị 404.
4. Cập nhật `Site URL` và `Redirect URLs` trên Supabase Auth khớp domain Vercel vừa deploy.

## 4. Tài liệu thiết kế, kế hoạch & bằng chứng

- Spec đã duyệt: `docs/superpowers/specs/2026-12-02-roombook-mvp-design.md`
- Kế hoạch triển khai: `docs/superpowers/plans/2026-12-02-roombook-mvp.md`
- Bảng bằng chứng nghiệm thu: `docs/superpowers/verification/2026-12-02-mvp-evidence.md`
