# RoomBook MVP — Tài liệu Thiết kế (Design Spec)

- **Ngày:** 02/12/2026
- **Trạng thái:** Draft — chờ khách hàng duyệt (chưa triển khai code)
- **Phạm vi:** Dự án MVP đầy đủ (8 module) trên nền React starter hiện có (`src/App.tsx`, `src/App.css`, `src/data.ts`)

---

## 1. Bối cảnh & Mục tiêu (Intent & Why)

Sinh viên cần đặt phòng học nhóm nhanh, minh bạch và không bị trùng giờ. Mã nguồn starter hiện tại (`src/App.tsx`, `src/data.ts`, `src/App.css`) đã hoàn thiện giao diện thương hiệu RoomBook (Hero, phòng nổi bật, lưới lịch mẫu 3 phòng, hiệu ứng GSAP) nhưng toàn bộ dữ liệu là hằng số cố định ngày `02/12/2026`, khung giờ cứng `08:00–12:00`, chưa có xác thực, API, database hay nghiệp vụ đặt/hủy phòng.

Mục tiêu của MVP là biến giao diện starter này thành ứng dụng chạy thật, lưu dữ liệu bền vững, chống trùng tuyệt đối kể cả khi hai người đặt đồng thời, bảo vệ quyền sở hữu từ phía server, có chế độ hiển thị trạng thái phòng công khai (**Display**) và triển khai lên đường link công khai (**Deploy**) kèm bằng chứng **Nghiệm thu** kiểm chứng được.

---

## 2. Mục tiêu, Ngoài phạm vi & Anti-goals

### Goals (Phải đạt trong MVP)
1. **Giữ nguyên ngôn ngữ thiết kế UI hiện có** của RoomBook (header, hero, thẻ phòng, bento, bảng lịch `rb-table-card`, hệ màu, font, hiệu ứng GSAP và responsive `375px`).
2. **8 module chạy thật end-to-end:**
   - **Auth & Phân quyền:** Tài khoản thật, 2 vai trò (`student`, `admin`).
   - **Xem lịch:** Lọc theo phòng & chọn ngày, hiển thị khung giờ hoạt động `07:00–21:00`.
   - **Đặt phòng:** Mở modal từ ô trống hoặc nút `Đặt phòng ngay`, đặt slot chẵn 1 giờ (1–3 tiếng/lượt).
   - **Chống trùng & Đồng thời:** Chặn trùng một phần/hoàn toàn/bao chứa (`[start, end)`), cho phép liền kề, an toàn khi nhiều request gửi song song.
   - **Lịch của tôi:** Xem danh sách lịch đã đặt (`Đang hoạt động` và `Đã hủy`).
   - **Hủy & Quyền sở hữu:** Hủy mềm (`active` → `cancelled`), mở lại khung giờ ngay, chỉ chủ lịch hoặc Admin mới hủy được.
   - **Display công khai:** Màn hình trạng thái phòng thời gian thực (`Đang trống` / `Đang sử dụng` / `Lịch sắp tới`) không cần đăng nhập.
   - **Nghiệm thu & Deploy:** Deploy công khai (Vercel/Netlify + Supabase Cloud) và chạy trọn bộ checklist nghiệm thu có bằng chứng.

### Non-goals (Ngoài phạm vi MVP)
- Quản trị CRUD thêm/sửa/xóa phòng học (danh sách 3 phòng A, B, C giữ cố định trong DB).
- Đặt lịch lẻ phút / nửa giờ (`09:30–10:30`), lịch lặp định kỳ, duyệt đặt phòng nhiều cấp.
- Thanh toán, thông báo SMS/Email tự động, check-in QR, đánh giá phòng.
- Đổi giờ / chỉnh sửa lịch trực tiếp (người dùng hủy lịch cũ và đặt lại khung giờ mới).

### Anti-goals (Coi như thất bại dù tính năng trông có vẻ chạy)
- Tin tưởng `userId` hoặc `role` do frontend tự gửi lên để xác thực/phân quyền.
- Chỉ kiểm tra trùng giờ ở frontend hoặc check-then-insert trên ứng dụng mà không có khóa ở database (vẫn bị trùng khi 2 request đến cùng lúc).
- Coi dữ liệu hằng số `src/data.ts` xuất hiện lại sau reload là persistence.
- Lộ thông tin cá nhân nhạy cảm (email, mật khẩu, token) trên màn hình Display công khai hoặc trong mã nguồn frontend.
- Phá vỡ bố cục thẩm mỹ hiện tại của RoomBook hoặc vỡ layout trên màn hình `375px`.

---

## 3. Ràng buộc (Constraints)

- **Frontend hiện hữu:** React 19 + TypeScript + Vite 8 + GSAP (`package.json`), giữ nguyên cấu trúc giao diện thương hiệu tại `src/App.tsx` và `src/App.css`.
- **Múi giờ chuẩn:** `Asia/Ho_Chi_Minh` (`UTC+07:00`). Mọi phép tính "ngày hôm nay", "quá khứ", "khung giờ `07:00–21:00`" và trạng thái màn Display đều lấy chuẩn `Asia/Ho_Chi_Minh` và kiểm tra theo giờ server (`now()`).
- **Bảo mật cấu hình:** Không commit service-role key, DB password hay PAT vào repo. Frontend chỉ dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` (publishable key).

---

## 4. Các phương án kiến trúc đã cân nhắc (Approaches)

| Phương án | Kiến trúc | Trade-off |
|---|---|---|
| **Phương án 1 (Đã chọn)** | **React SPA + Supabase (Auth + PostgreSQL + RLS/RPC) + Deploy Vercel/Netlify** | Gọn nhất, ít điểm gãy deploy, chống trùng đồng thời nguyên tử ngay ở Postgres (`EXCLUDE USING gist`), khớp hệ sinh thái Supabase trong tài liệu dự án. Nhược: nghiệp vụ server nằm ở Postgres RPC/RLS thay vì server Node REST riêng. |
| Phương án 2 | React SPA + Backend REST API riêng (Node.js/Express/Fastify) + PostgreSQL + Deploy 2 dịch vụ | Tách bạch tuyệt đối `UI → REST API → Server → DB`, mã HTTP rất dễ quan sát trên Network tab. Nhược: phải quản trị & deploy 2 dịch vụ, cấu hình CORS/JWT phức tạp, dễ gặp cold-start ở gói host miễn phí. |
| Phương án 3 | Lai: React SPA + Supabase (Auth/DB/RLS cho đọc) + Supabase Edge Functions (Tạo & Hủy lịch) + Deploy Vercel/Netlify | Một nền tảng cloud duy nhất và có REST endpoint trả HTTP code tùy biến. Nhược: thêm lớp Edge Functions (Deno) cần triển khai và debug riêng. |

**Lý do chọn Phương án 1:** Đáp ứng đầy đủ toàn bộ yêu cầu bảo mật (Auth server-verified, RLS, RPC), chống trùng đồng thời ở tầng DB, triển khai đơn giản 1 frontend tĩnh + Supabase Cloud, giảm tối đa rủi ro trễ tiến độ cho MVP 8 module.

---

## 5. Thiết kế chi tiết các quyết định đã chốt

*(Ghi chú phân biệt: **[Khách hàng chốt]** = quyết định trực tiếp từ phiên trao đổi; **[Đề xuất thiết kế]** = chi tiết mặc định hợp lý được bổ sung cho đầy đủ, khách hàng có thể chỉnh lại khi duyệt.)*

### 5.1. Auth & Phân quyền (Module 1)
- **[Khách hàng chốt]** Tài khoản thật với 2 vai trò: `student` (mặc định khi đăng ký) và `admin`.
- **[Khách hàng chốt]** Người chưa đăng nhập vẫn xem được `Tổng quan`, `Lịch phòng` (chỉ đọc) và `Display`. Muốn đặt phòng, xem `Lịch của tôi` hoặc hủy lịch phải đăng nhập.
- **[Khách hàng chốt]** **Bật xác nhận email (`Confirm email = ON`)** trên Supabase Auth:
  - Khi đăng ký mới (Email + Mật khẩu + `full_name`), hệ thống gửi email kích hoạt và hiển thị màn hình/trạng thái **"Vui lòng kiểm tra email để xác nhận tài khoản"** (chưa cấp phiên đăng nhập cho tới khi bấm link xác nhận).
  - Bổ sung route xử lý Auth Callback (ví dụ `/auth/callback`) và cấu hình Supabase **Site URL + Redirect URLs** cho cả local (`localhost`) và domain deploy công khai.
  - Vì SMTP mặc định của Supabase giới hạn khoảng ~2 email/giờ: cấu hình custom SMTP nếu có, và chuẩn bị sẵn các tài khoản đã xác nhận (`student A`, `student B`, `admin`) trên Supabase Dashboard cho lượt kiểm thử tự động/nhiều lần, kết hợp kiểm thử 1 lượt đăng ký & xác nhận email thật.
- **[Đề xuất thiết kế]** Hình thức đăng nhập MVP là **Email + Mật khẩu** qua Supabase Auth (có thể bổ sung OAuth Google/GitHub sau mà không đổi schema). Database trigger tự tạo dòng trong `profiles` với `role = 'student'` khi có user mới.
- **[Đề xuất thiết kế]** Tài khoản `admin` được cấp quyền trực tiếp ở database (SQL seed/migration hoặc Supabase Dashboard bởi quản trị hệ thống) — **không có UI hay API cho người dùng tự đăng ký hoặc tự nâng cấp thành `admin`**.

### 5.2. Xem lịch & Đặt phòng (Module 2 & 3)
- **[Khách hàng chốt]** Danh sách 3 phòng giữ cố định (seed vào bảng `rooms`):
  - `a`: Phòng A · 6 chỗ · Tầng 2 (`Khu A, Tầng 2`)
  - `b`: Phòng B · 10 chỗ · Tầng 2 (`Khu Thư viện, Tầng 2`)
  - `c`: Phòng C · 4 chỗ · Tầng 3 (`Khu Yên tĩnh, Tầng 3`)
- **[Khách hàng chốt]** Quy tắc thời gian:
  - Múi giờ: `Asia/Ho_Chi_Minh`.
  - Khung giờ hoạt động mỗi ngày: **`07:00` đến `21:00`** (14 slot 1 giờ: `07:00–08:00` ... `20:00–21:00`).
  - Bước thời gian: **chỉ slot chẵn 1 giờ** (`minute = 0, second = 0`).
  - Thời lượng mỗi lượt đặt: **tối thiểu 1 giờ, tối đa 3 giờ** (`1 <= end_hour - start_hour <= 3`).
  - Không cho đặt vào thời điểm đã qua (`start_at > now()` theo giờ server).
  - Bắt buộc có **mục đích buổi học (`title`)** (cắt khoảng trắng, dài `3–80` ký tự — **[Đề xuất thiết kế]**).
- **[Đề xuất thiết kế]** Cho phép đặt trước trong khoảng **tối đa 14 ngày** kể từ hôm nay (tránh spam lịch xa vô hạn).
- **[Khách hàng chốt — UI]** Giữ nguyên bố cục `rb-table-card` ở trang `Lịch phòng`:
  - Thanh công cụ (`rb-toolbar`) giữ bộ lọc phòng (`Tất cả phòng`, `Phòng A`, `Phòng B`, `Phòng C`), thay nhãn ngày cố định bằng **bộ chọn ngày** (mặc định hôm nay theo `Asia/Ho_Chi_Minh`, có nút `< Hôm trước / Hôm nay / Hôm sau >` + input date) và nút `Đặt phòng ngay`.
  - Bảng lịch cuộn ngang mượt (`overflow-x: auto`, cột tên phòng sticky bên trái) cho 14 cột giờ `07:00`–`20:00`.
  - Ô trống hợp lệ (chưa qua giờ) cho phép bấm trực tiếp → mở **Modal đặt phòng** đã điền sẵn `Phòng`, `Ngày`, `Giờ bắt đầu`. Nếu chưa đăng nhập → mở Modal Auth:
    - Đăng nhập bằng tài khoản đã xác nhận → mở lại ngay Modal đặt phòng với đúng `Phòng / Ngày / Giờ` vừa chọn.
    - Đăng ký tài khoản mới → hiển thị hướng dẫn kiểm tra email để xác nhận (sau khi bấm link xác nhận ở hộp thư và quay lại web, người dùng đăng nhập và đặt phòng bình thường).
  - Các lịch kéo dài 2–3 giờ hiển thị rõ thuộc cùng 1 booking (gộp `colSpan` hoặc hiển thị cùng khối màu/nhãn giờ `09:00–11:00`).
  - Trên bảng lịch công khai: chỉ hiện `title` và khung giờ (và nhãn `Của tôi` nếu trùng user đang đăng nhập); **không hiển thị email cá nhân** của người đặt.
  - Hỗ trợ đủ 4 trạng thái UI (`loading`, `empty`, `error`, `success`), đóng modal bằng `Esc`, focus hợp lý cho bàn phím và tương thích chiều rộng `375px`.

### 5.3. Chống trùng & An toàn đồng thời (Module 4)
- **[Khách hàng chốt]** Quy tắc khoảng nửa mở **`[start_at, end_at)`**:
  - Hai lịch liền kề cùng phòng (ví dụ `09:00–10:00` và `10:00–11:00`) → **cho phép**.
  - Trùng hoàn toàn (`09:00–10:00` vs `09:00–10:00`), trùng một phần (`09:00–11:00` vs `10:00–12:00`), hoặc bao chứa (`09:00–12:00` vs `10:00–11:00`) trên cùng phòng khi cả hai đều `active` → **từ chối (`409 Conflict`)**, dữ liệu DB không đổi.
  - Khác phòng cùng giờ → **cho phép**.
  - Gửi giờ lẻ phút (ví dụ `09:30–10:30`), `start >= end`, vượt ngoài `07:00–21:00`, thời lượng `> 3h`, quá khứ, hoặc thiếu `title` → **server từ chối (`400 Bad Request`)**, UI hiển thị lý do rõ ràng, DB không đổi.
- **[Khách hàng chốt]** Chống trùng đồng thời ở tầng database:
  - Bật extension `btree_gist` trong PostgreSQL.
  - Ràng buộc `EXCLUDE USING gist (room_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'active')`.
  - Khi 2 request gửi song song cùng phòng & khung giờ chồng nhau, PostgreSQL tuần tự hóa/chặn ở mức index: đúng 1 giao dịch thành công, giao dịch còn lại nhận lỗi exclusion violation (`23P01`) và trả về xung đột (`409`).

### 5.4. Lịch của tôi, Hủy mềm & Quyền sở hữu (Module 5 & 6)
- **[Khách hàng chốt]** Tab **`Lịch của tôi`** trên header (yêu cầu đăng nhập):
  - Sinh viên thấy toàn bộ lịch do chính mình tạo, có bộ lọc trạng thái (`Đang hoạt động` / `Đã hủy` / `Tất cả`), sắp xếp lịch sắp tới trước.
  - Với tài khoản `admin`: có thêm công tắc/tab phụ **`Quản lý tất cả lịch`** (lọc theo ngày/phòng/trạng thái) để xem và hủy mọi lịch đang hoạt động khi cần.
- **[Khách hàng chốt]** Cơ chế **Hủy mềm (`active` → `cancelled`)**:
  - Được hủy khi `status = 'active'` và **trước giờ bắt đầu** (`start_at > now()` theo giờ server).
  - Sau khi hủy: khung giờ đó biến mất khỏi bảng lịch chung và **mở lại ngay** để chính người đó hoặc người khác đặt mới (do `EXCLUDE` chỉ áp dụng `WHERE status = 'active'`).
  - Trong `Lịch của tôi`: bản ghi vẫn hiển thị với nhãn `Đã hủy`, thời điểm hủy và chỉ rõ nếu `Đã bị hủy bởi Admin` (kèm `cancel_reason` nếu Admin có nhập).
  - **[Đề xuất thiết kế]** Bấm Hủy có bước xác nhận ngắn (Modal/confirm nội tuyến; với Admin có ô nhập `Lý do hủy` tùy chọn).
- **[Khách hàng chốt]** Quyền sở hữu kiểm soát trên server:
  - Sinh viên chỉ hủy được lịch có `user_id = auth.uid()`.
  - Admin hủy được mọi lịch `active` chưa bắt đầu.
  - Nếu sinh viên B gửi request trực tiếp tới API/RPC để hủy lịch của sinh viên A → server từ chối (`403 Forbidden`), dữ liệu DB hoàn toàn không đổi.

### 5.5. Màn hình Display công khai (Module 7)
- **[Khách hàng chốt]** Tab/route **`Display`** công khai (không cần đăng nhập, có thể bật chế độ toàn màn hình gọn sạch để chiếu bảng tin).
- Hiển thị đồng hồ hiện tại (`Asia/Ho_Chi_Minh`) và **3 thẻ lớn tương ứng Phòng A, Phòng B, Phòng C** (giữ phong cách thị giác RoomBook):
  - Trạng thái hiện tại:
    - **`Đang sử dụng`** (nếu có lịch `active` thỏa `start_at <= now() < end_at`): hiển thị mục đích buổi học, khung giờ đang diễn ra và thời gian còn lại.
    - **`Đang trống`** (ngược lại): hiển thị trống đến mấy giờ (dựa trên lịch kế tiếp trong ngày) hoặc `Trống đến hết ngày (21:00)`.
    - **`Ngoài giờ hoạt động`** nếu thời điểm hiện tại ngoài `07:00–21:00` (**[Đề xuất thiết kế]**).
  - Hiển thị **`Lịch sắp tới hôm nay`** (tối đa 2–3 khung tiếp theo của phòng đó).
- **[Đề xuất thiết kế]** Tự động làm mới dữ liệu mỗi **30 giây** (kèm nút làm mới thủ công & dấu thời gian cập nhật gần nhất) và **ẩn hoàn toàn thông tin định danh cá nhân** (email/user_id) để đảm bảo riêng tư khi chiếu công khai.

### 5.6. Gắn vào Điều hướng & UI hiện có
Giữ nguyên thiết kế của `src/App.tsx` và `src/App.css`, mở rộng tối giản trên Header:
```text
[RoomBook.]  Tổng quan | Lịch phòng | Lịch của tôi | Display | Lộ trình   [Tìm phòng...]  [Đặt phòng ngay]  [Đăng nhập / Tên user]
```
- `Tổng quan`: giữ nguyên Hero, khối tiện ích, 4 thẻ phòng nổi bật (bấm thẻ vẫn chuyển sang `Lịch phòng` đã lọc đúng phòng), Bento, 3 bước đặt phòng. Nút `Đặt phòng ngay` mở trực tiếp `Lịch phòng` + mở Modal đặt phòng (hoặc yêu cầu đăng nhập trước).
- `Lịch phòng`: bảng lịch ngày thật từ Supabase, bộ chọn ngày, lọc phòng, click ô trống mở Modal đặt phòng.
- `Lịch của tôi`: danh sách thẻ lịch của user (và chế độ quản trị cho `admin`), hỗ trợ hủy mềm.
- `Display`: bảng trạng thái 3 phòng công khai.
- `Lộ trình`: giữ lại nội dung hiện có của starter để không mất phần học liệu sẵn có (**[Đề xuất thiết kế]**).

---

## 6. Kiến trúc Dữ liệu, Bảo mật (RLS) & Hợp đồng RPC

### 6.1. Lược đồ bảng PostgreSQL (Supabase)
1. **`rooms`**
   - `id text primary key` (`'a'`, `'b'`, `'c'`)
   - `name text not null`, `capacity int not null`, `location text not null`, `area text not null`, `sort_order int not null`
   - RLS: mọi người (`anon`, `authenticated`) đều được `SELECT`; không cho client `INSERT/UPDATE/DELETE`.
2. **`profiles`**
   - `id uuid primary key references auth.users(id) on delete cascade`
   - `full_name text not null`
   - `role text not null default 'student' check (role in ('student', 'admin'))`
   - `created_at timestamptz not null default now()`
   - Trigger khi tạo `auth.users` tự chèn dòng `profiles` với `role = 'student'`.
   - RLS: user chỉ `SELECT` được profile của chính mình (hoặc `admin` đọc được danh sách tên để quản lý); user không được sửa cột `role`.
3. **`bookings`**
   - `id uuid primary key default gen_random_uuid()`
   - `room_id text not null references rooms(id)`
   - `user_id uuid not null references auth.users(id)`
   - `title text not null check (char_length(trim(title)) between 3 and 80)`
   - `start_at timestamptz not null`
   - `end_at timestamptz not null`
   - `status text not null default 'active' check (status in ('active', 'cancelled'))`
   - `cancelled_at timestamptz null`
   - `cancelled_by uuid null references auth.users(id)`
   - `cancelled_by_role text null check (cancelled_by_role in ('student', 'admin'))`
   - `cancel_reason text null check (cancel_reason is null or char_length(trim(cancel_reason)) <= 200)`
   - `created_at timestamptz not null default now()`
   - Ràng buộc DB:
     - `check (end_at > start_at)`
     - `EXCLUDE USING gist (room_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&) WHERE (status = 'active')`
   - **Quyền ghi trực tiếp vào bảng `bookings` bị khóa ở RLS** (không cho client `INSERT/UPDATE/DELETE` tự do lên bảng) — mọi thao tác tạo và hủy bắt buộc đi qua 2 hàm RPC `SECURITY DEFINER` có kiểm soát chặt `auth.uid()`.
4. **Public Read View (`public_active_bookings`)**
   - Expose chỉ các cột an toàn: `id, room_id, title, start_at, end_at, is_mine` (tính từ `user_id = auth.uid()`, `false` nếu chưa đăng nhập) với điều kiện `status = 'active'`.
   - Đảm bảo cả trang `Lịch phòng` lẫn `Display` không bao giờ trả `user_id` hay email của người khác về trình duyệt.

### 6.2. Hợp đồng RPC phía Server
| Hàm RPC / Query | Input | Kiểm tra server | Thành công | Lỗi & Mã ứng xử |
|---|---|---|---|---|
| `create_booking` | `p_room_id` (`text`), `p_start_at` (`timestamptz`), `p_end_at` (`timestamptz`), `p_title` (`text`) — **[Đề xuất thiết kế]** truyền ISO-8601 có offset `+07:00` để RPC kiểm tra tường minh giờ lẻ phút | Yêu cầu `auth.uid() IS NOT NULL`; `p_room_id` tồn tại; quy đổi `p_start_at`/`p_end_at` sang giờ địa phương `Asia/Ho_Chi_Minh` rồi kiểm tra: cùng một ngày lịch, phút = 0 & giây = 0 (chặn giờ lẻ như `09:30`), giờ trong `07:00..21:00`, `p_end_at > p_start_at`, thời lượng từ 1 đến 3 giờ, `p_start_at > now()`, ngày đặt trong 14 ngày tới, `title` 3–80 ký tự. Insert vào `bookings` với `user_id = auth.uid()`. | Trả bản ghi booking vừa tạo | Chưa đăng nhập → `401`/auth error; sai dữ liệu/giờ lẻ `09:30`/quá khứ → `400` (`raise exception` mã `22023` kèm thông báo lỗi rõ ràng); trùng giờ (kể cả đồng thời) → Postgres `23P01` map HTTP **`409 Conflict`**. |
| `cancel_booking` | `p_booking_id` (`uuid`), `p_reason` (`text default null`) | Yêu cầu `auth.uid() IS NOT NULL`; tìm booking; nếu không tồn tại → `404`/`P0002`; kiểm tra `booking.user_id = auth.uid()` HOẶC user có `role = 'admin'` trong `profiles` (nếu không → raise `42501` → HTTP **`403 Forbidden`**); kiểm tra `status = 'active'` và `start_at > now()` (nếu không → `400`/`409`). Cập nhật `status = 'cancelled'`, `cancelled_at = now()`, `cancelled_by = auth.uid()`, `cancelled_by_role`, `cancel_reason`. | Trả bản ghi booking sau khi hủy | Sai quyền → **`403 Forbidden`**, DB không đổi; đã hủy hoặc đã quá giờ bắt đầu → `400`/`409`, DB không đổi. |
| `list_my_bookings` / RLS `SELECT` | Bộ lọc trạng thái (và chế độ `all` chỉ khi `admin`) | `auth.uid()` bắt buộc; `student` chỉ đọc dòng của mình, `admin` mới đọc được toàn bộ khi chọn chế độ quản trị. | Danh sách lịch (kèm thông tin phòng, `status`, `cancelled_by_role`, `cancel_reason`) | Chưa đăng nhập → `401` |
| `public_active_bookings` | `date` (tính khoảng `00:00–24:00` theo `Asia/Ho_Chi_Minh`), `room_id` tùy chọn | Công khai, chỉ đọc lịch `active`, không trả email/UID người khác. | Danh sách block lịch cho `Lịch phòng` & `Display` | Lỗi mạng → UI báo lỗi + nút Thử lại |

---

## 7. Nghiệm thu & Deploy (Module 8)

### 7.1. Tiêu chí nghiệm thu kiểm tra được (Acceptance Criteria)
Mỗi AC đều đối chiếu được trên **UI + Network response + bản ghi DB**:

| AC | Kịch bản kiểm tra | Kết quả mong đợi quan sát được | Tác động dữ liệu |
|---|---|---|---|
| AC-01 | Tạo lịch hợp lệ (`student A`, Phòng A, ngày hợp lệ, `09:00–11:00`, có mục đích) | Modal đóng, thông báo thành công, block hiện trên bảng lịch đúng phòng/giờ, hiển thị trong `Lịch của tôi`. | Thêm 1 dòng `status = 'active'`, `user_id = A`. |
| AC-02 | Reload trang (F5) sau khi tạo lịch | Dữ liệu được tải lại từ Supabase API; lịch vừa đặt vẫn hiển thị đúng trên `Lịch phòng`, `Lịch của tôi` và `Display`. | Không đổi DB; xác nhận Network gọi API thật. |
| AC-03 | Lọc theo phòng & chọn ngày khác | Chỉ hiển thị lịch đúng phòng và đúng ngày đang chọn; không lẫn lịch ngày/phòng khác. | Chỉ đọc. |
| AC-04 | Đặt trùng hoàn toàn (`09:00–11:00`) hoặc trùng một phần (`10:00–12:00`) / bao chứa (`08:00–11:00`) cùng phòng | Server trả lỗi xung đột (`409`); UI giữ modal mở và hiển thị rõ lý do trùng giờ. | DB không thêm dòng mới. |
| AC-05 | Đặt 2 lịch liền kề (`09:00–10:00` và `10:00–11:00`) cùng phòng | Cả 2 lịch đều tạo thành công và hiển thị cạnh nhau trên bảng lịch. | Thêm đủ 2 dòng `active`. |
| AC-06 | Đặt khác phòng cùng giờ (Phòng A `09:00–10:00` và Phòng B `09:00–10:00`) | Cả 2 lịch đều tạo thành công. | Thêm đủ 2 dòng `active`. |
| AC-07 | Dữ liệu sai (giờ bắt đầu `>=` kết thúc, thời lượng `> 3h`, ngoài `07:00–21:00`, giờ quá khứ, gửi giờ lẻ `09:30` trực tiếp lên RPC, hoặc thiếu mục đích) | Server từ chối (`400`), UI giải thích lỗi rõ ràng. | DB không đổi. |
| AC-08 | Chống trùng đồng thời: 2 request song song (từ 2 tab/script) đặt cùng phòng, cùng giờ `14:00–15:00` | Đúng 1 request thành công, request còn lại nhận lỗi xung đột (`409`). | DB chỉ tồn tại duy nhất 1 lịch `active` cho khung giờ đó. |
| AC-09 | `student A` tự hủy lịch của mình trước giờ bắt đầu | Lịch biến mất khỏi bảng lịch chung; trong `Lịch của tôi` chuyển sang `Đã hủy`; reload vẫn giữ nguyên. | Dòng chuyển `status = 'cancelled'`, `cancelled_by = A`, `cancelled_by_role = 'student'`. |
| AC-10 | Đặt lại đúng khung giờ vừa hủy | Tạo mới thành công cho cả `student A` hoặc `student B`. | Thêm dòng `active` mới; dòng `cancelled` cũ vẫn còn nguyên lịch sử. |
| AC-11 | `student B` gọi trực tiếp `cancel_booking` lên lịch của `student A` | Server từ chối (`403 Forbidden`). | Bản ghi của `A` vẫn `status = 'active'`, không đổi. |
| AC-12 | `admin` hủy lịch `active` của `student A` (kèm lý do tùy chọn) | Hủy thành công; bảng chung trống lại; trong `Lịch của tôi` của `A` hiện `Đã hủy bởi Admin` (+ lý do nếu có). | `status = 'cancelled'`, `cancelled_by = admin`, `cancelled_by_role = 'admin'`. |
| AC-13 | Màn hình `Display` khi chưa đăng nhập | Hiển thị đúng trạng thái hiện tại (`Đang trống` / `Đang sử dụng` / `Ngoài giờ`) và lịch kế tiếp của 3 phòng theo `Asia/Ho_Chi_Minh`; không lộ email/UID; tự cập nhật sau chu kỳ refresh. | Chỉ đọc qua view công khai. |
| AC-14 | Đăng ký mới & xác nhận email (`Confirm email = ON`) | Tài khoản mới đăng ký hiện thông báo yêu cầu xác nhận email và chưa đặt phòng được; sau khi mở link xác nhận về `/auth/callback`, đăng nhập thành công với vai trò `student` và đặt phòng bình thường. | Có bản ghi `auth.users` đã xác nhận + dòng tương ứng trong `profiles` (`role = 'student'`). |
| AC-15 | Chạy trên bản Deploy công khai (Vercel/Netlify) + kiểm tra responsive `375px` | URL công khai truy cập được từ máy khác, Auth (kể cả callback), Đặt/Hủy/Display hoạt động bình thường không lỗi CORS/env, giao diện không vỡ ngang ở `375px`. | Dữ liệu đồng bộ trực tiếp với Supabase Cloud. |

### 7.2. Deploy
- **Database & Auth:** Supabase Cloud (chạy SQL migration tạo bảng, trigger `profiles`, extension `btree_gist`, `EXCLUDE` constraint, RLS, public view, 2 RPC; seed 3 phòng; bật `Confirm email = ON`, cấu hình `Site URL` & `Redirect URLs` cho local + domain deploy, cấu hình custom SMTP hoặc chuẩn bị sẵn bộ tài khoản test đã xác nhận `student A`, `student B`, `admin`).
- **Frontend:** Deploy bản build Vite (`npm run build`) lên **Vercel** (hoặc **Netlify**) với biến môi trường `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, cấu hình SPA rewrite (`index.html`) để hỗ trợ route `/auth/callback` và `/display`.

---

## 8. Những phần để cho người triển khai (Left to the Builder)

- Cách tổ chức thư mục mã nguồn trong `src/` (tách components, hooks, Supabase client, types) và giữ nguyên các class/style cốt lõi trong `src/App.css`.
- Lựa chọn cụ thể giữa Vercel hay Netlify dựa trên tài khoản sẵn có của nhóm, miễn đảm bảo SPA routing và biến môi trường sạch.
- Lựa chọn điều hướng bằng state hay URL path/hash (miễn link trực tiếp vào `/display` hoặc mở chế độ Display thuận tiện).
- Chi tiết thông điệp toast/inline error tiếng Việt và cách viết script kiểm thử tự động cho case gửi 2 request đồng thời (AC-08).
