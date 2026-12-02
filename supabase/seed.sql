-- Seed fixed RoomBook MVP rooms (idempotent)
insert into public.rooms (id, name, capacity, location, area, sort_order)
values
  ('a', 'Phòng A', 6, 'Tầng 2', 'Khu A, Tầng 2', 1),
  ('b', 'Phòng B', 10, 'Tầng 2', 'Khu Thư viện, Tầng 2', 2),
  ('c', 'Phòng C', 4, 'Tầng 3', 'Khu Yên tĩnh, Tầng 3', 3)
on conflict (id) do update
set
  name = excluded.name,
  capacity = excluded.capacity,
  location = excluded.location,
  area = excluded.area,
  sort_order = excluded.sort_order;
