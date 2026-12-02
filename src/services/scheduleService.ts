import { mapRpcError, RoomBookApiError } from "../lib/errors";
import { getSupabaseClient } from "../lib/supabase";
import { getVnDayBounds } from "../lib/time";
import type { PublicBooking, Room } from "../types/roombook";

export async function fetchRooms(): Promise<Room[]> {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("rooms")
    .select("id, name, capacity, location, area, sort_order")
    .order("sort_order", { ascending: true });

  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }
  return (data ?? []) as Room[];
}

export async function fetchPublicBookingsByDate(
  dateStr: string,
  roomId?: string
): Promise<PublicBooking[]> {
  const client = getSupabaseClient();
  const { startIso, endIso } = getVnDayBounds(dateStr);

  let query = client
    .from("public_active_bookings")
    .select("id, room_id, title, start_at, end_at, is_mine")
    .lt("start_at", endIso)
    .gt("end_at", startIso)
    .order("start_at", { ascending: true });

  if (roomId && roomId !== "all") {
    query = query.eq("room_id", roomId);
  }

  const { data, error } = await query;
  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }
  return (data ?? []) as PublicBooking[];
}
