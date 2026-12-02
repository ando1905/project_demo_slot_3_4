import { mapRpcError, RoomBookApiError } from "../lib/errors";
import { getSupabaseClient } from "../lib/supabase";
import { buildVnIsoTimestamp, getVnDayBounds } from "../lib/time";
import type { BookingStatus, MyBooking } from "../types/roombook";

export interface CreateBookingInput {
  roomId: string;
  date: string;
  startHour: number;
  endHour: number;
  title: string;
}

export type BookingStatusFilter = "all" | BookingStatus;

export interface AdminBookingFilters {
  date?: string;
  roomId?: string;
  status: BookingStatusFilter;
}

const BOOKING_SELECT =
  "id, room_id, user_id, title, start_at, end_at, status, cancelled_at, cancelled_by, cancelled_by_role, cancel_reason, created_at, rooms(name, location, capacity)";

export async function createBooking(
  input: CreateBookingInput
): Promise<MyBooking> {
  const client = getSupabaseClient();
  const startAt = buildVnIsoTimestamp(input.date, input.startHour);
  const endAt = buildVnIsoTimestamp(input.date, input.endHour);

  const { data, error } = await client.rpc("create_booking", {
    p_room_id: input.roomId,
    p_start_at: startAt,
    p_end_at: endAt,
    p_title: input.title.trim(),
  });

  if (error || !data) {
    throw new RoomBookApiError(mapRpcError(error));
  }

  return data as MyBooking;
}

export async function fetchMyBookings(
  statusFilter: BookingStatusFilter = "all"
): Promise<MyBooking[]> {
  const client = getSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();

  if (authError || !user) {
    throw new RoomBookApiError(
      mapRpcError({ status: 401, message: "Vui lòng đăng nhập để xem lịch của bạn." })
    );
  }

  let query = client
    .from("bookings")
    .select(BOOKING_SELECT)
    .eq("user_id", user.id)
    .order("start_at", { ascending: false });

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;
  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }
  return (data ?? []) as unknown as MyBooking[];
}

export async function fetchAllBookingsForAdmin(
  filters: AdminBookingFilters
): Promise<MyBooking[]> {
  const client = getSupabaseClient();

  let query = client
    .from("bookings")
    .select(BOOKING_SELECT)
    .order("start_at", { ascending: false });

  if (filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.roomId && filters.roomId !== "all") {
    query = query.eq("room_id", filters.roomId);
  }
  if (filters.date) {
    const { startIso, endIso } = getVnDayBounds(filters.date);
    query = query.lt("start_at", endIso).gt("end_at", startIso);
  }

  const { data, error } = await query;
  if (error) {
    throw new RoomBookApiError(mapRpcError(error));
  }
  return (data ?? []) as unknown as MyBooking[];
}

export async function cancelBooking(
  bookingId: string,
  reason?: string
): Promise<MyBooking> {
  const client = getSupabaseClient();
  const cleanReason = reason?.trim() ? reason.trim() : null;

  const { data, error } = await client.rpc("cancel_booking", {
    p_booking_id: bookingId,
    p_reason: cleanReason,
  });

  if (error || !data) {
    throw new RoomBookApiError(mapRpcError(error));
  }

  return data as MyBooking;
}
