-- RoomBook MVP Schema, Constraints, RLS, Public View & RPCs
-- Target: Supabase Cloud (PostgreSQL 15+)
-- Timezone standard: Asia/Ho_Chi_Minh (UTC+07:00)

create extension if not exists btree_gist;

-- 1. Rooms (fixed MVP catalog)
create table if not exists public.rooms (
  id text primary key,
  name text not null,
  capacity int not null check (capacity > 0),
  location text not null,
  area text not null,
  sort_order int not null default 0
);

alter table public.rooms enable row level security;

drop policy if exists "rooms_public_read" on public.rooms;
create policy "rooms_public_read"
  on public.rooms
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete on public.rooms from anon, authenticated;

-- 2. Profiles & Roles (student | admin)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

drop policy if exists "profiles_read_own_or_admin" on public.profiles;
create policy "profiles_read_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_name_only" on public.profiles;
create policy "profiles_update_own_name_only"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

revoke insert, delete on public.profiles from anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');
  if v_name is null then
    v_name := split_part(coalesce(new.email, 'Sinh viên'), '@', 1);
  end if;

  insert into public.profiles (id, full_name, role)
  values (new.id, v_name, 'student')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 3. Bookings with atomic anti-overlap EXCLUDE constraint
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id),
  user_id uuid not null references auth.users(id),
  title text not null check (char_length(trim(title)) between 3 and 80),
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'cancelled')),
  cancelled_at timestamptz null,
  cancelled_by uuid null references auth.users(id),
  cancelled_by_role text null check (cancelled_by_role in ('student', 'admin')),
  cancel_reason text null check (cancel_reason is null or char_length(trim(cancel_reason)) <= 200),
  created_at timestamptz not null default now(),
  constraint bookings_time_order check (end_at > start_at),
  constraint bookings_no_overlap
    exclude using gist (
      room_id with =,
      tstzrange(start_at, end_at, '[)') with &&
    ) where (status = 'active')
);

create index if not exists idx_bookings_room_start on public.bookings (room_id, start_at);
create index if not exists idx_bookings_user_start on public.bookings (user_id, start_at desc);

alter table public.bookings enable row level security;

drop policy if exists "bookings_read_own_or_admin" on public.bookings;
create policy "bookings_read_own_or_admin"
  on public.bookings
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Lock all direct client writes; writes MUST go through verified RPCs
revoke insert, update, delete on public.bookings from anon, authenticated;

-- 4. Public read-only view (hides user_id and email for Schedule & Display)
create or replace view public.public_active_bookings as
select
  b.id,
  b.room_id,
  b.title,
  b.start_at,
  b.end_at,
  coalesce(b.user_id = auth.uid(), false) as is_mine
from public.bookings b
where b.status = 'active';

grant select on public.public_active_bookings to anon, authenticated;

-- 5. RPC: create_booking
create or replace function public.create_booking(
  p_room_id text,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_title text
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_title text := trim(coalesce(p_title, ''));
  v_start_local timestamp;
  v_end_local timestamp;
  v_today_local date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_start_hour int;
  v_end_hour int;
  v_duration_sec numeric;
  v_row public.bookings;
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để đặt phòng.'
      using errcode = '42501';
  end if;

  if not exists (select 1 from public.rooms where id = p_room_id) then
    raise exception 'Phòng học không tồn tại.'
      using errcode = '22023';
  end if;

  if char_length(v_clean_title) < 3 or char_length(v_clean_title) > 80 then
    raise exception 'Mục đích buổi học phải từ 3 đến 80 ký tự.'
      using errcode = '22023';
  end if;

  if p_start_at is null or p_end_at is null or p_end_at <= p_start_at then
    raise exception 'Giờ kết thúc phải sau giờ bắt đầu.'
      using errcode = '22023';
  end if;

  v_start_local := p_start_at at time zone 'Asia/Ho_Chi_Minh';
  v_end_local := p_end_at at time zone 'Asia/Ho_Chi_Minh';

  if v_start_local::date <> v_end_local::date then
    raise exception 'Lịch đặt phải nằm trong cùng một ngày theo giờ Việt Nam.'
      using errcode = '22023';
  end if;

  if extract(minute from v_start_local) <> 0
     or extract(second from v_start_local) <> 0
     or extract(minute from v_end_local) <> 0
     or extract(second from v_end_local) <> 0 then
    raise exception 'Chỉ hỗ trợ đặt theo khung giờ chẵn 1 giờ (ví dụ 09:00–11:00).'
      using errcode = '22023';
  end if;

  v_start_hour := extract(hour from v_start_local)::int;
  v_end_hour := extract(hour from v_end_local)::int;

  if v_start_hour < 7 or v_end_hour > 21 then
    raise exception 'Khung giờ hoạt động của phòng là từ 07:00 đến 21:00.'
      using errcode = '22023';
  end if;

  v_duration_sec := extract(epoch from (p_end_at - p_start_at));
  if v_duration_sec < 3600 or v_duration_sec > 10800 then
    raise exception 'Thời lượng mỗi lượt đặt phải từ 1 đến 3 giờ.'
      using errcode = '22023';
  end if;

  if p_start_at <= now() then
    raise exception 'Không thể đặt phòng vào khung giờ đã qua.'
      using errcode = '22023';
  end if;

  if v_start_local::date > v_today_local + 14 then
    raise exception 'Chỉ hỗ trợ đặt trước tối đa 14 ngày.'
      using errcode = '22023';
  end if;

  begin
    insert into public.bookings (room_id, user_id, title, start_at, end_at, status)
    values (p_room_id, v_uid, v_clean_title, p_start_at, p_end_at, 'active')
    returning * into v_row;
  exception
    when exclusion_violation then
      raise exception 'Khung giờ này đã trùng với một lịch đang hoạt động khác.'
        using errcode = 'PT409';
  end;

  return v_row;
end;
$$;

revoke all on function public.create_booking(text, timestamptz, timestamptz, text) from public;
grant execute on function public.create_booking(text, timestamptz, timestamptz, text) to authenticated;

-- 6. RPC: cancel_booking
create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
  v_booking public.bookings;
  v_clean_reason text := nullif(trim(coalesce(p_reason, '')), '');
  v_updated public.bookings;
begin
  if v_uid is null then
    raise exception 'Vui lòng đăng nhập để hủy lịch.'
      using errcode = '42501';
  end if;

  if v_clean_reason is not null and char_length(v_clean_reason) > 200 then
    raise exception 'Lý do hủy không được vượt quá 200 ký tự.'
      using errcode = '22023';
  end if;

  select *
  into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Không tìm thấy lịch đặt phòng.'
      using errcode = 'PT404';
  end if;

  v_is_admin := public.is_admin();

  if v_booking.user_id <> v_uid and not v_is_admin then
    raise exception 'Bạn không có quyền hủy lịch đặt của người khác.'
      using errcode = '42501';
  end if;

  if v_booking.status <> 'active' then
    raise exception 'Lịch đặt này đã được hủy trước đó.'
      using errcode = '22023';
  end if;

  if v_booking.start_at <= now() then
    raise exception 'Không thể hủy lịch đã bắt đầu hoặc đã qua.'
      using errcode = '22023';
  end if;

  update public.bookings
  set
    status = 'cancelled',
    cancelled_at = now(),
    cancelled_by = v_uid,
    cancelled_by_role = case
      when v_is_admin and v_booking.user_id <> v_uid then 'admin'
      else 'student'
    end,
    cancel_reason = v_clean_reason
  where id = p_booking_id
  returning * into v_updated;

  return v_updated;
end;
$$;

revoke all on function public.cancel_booking(uuid, text) from public;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
