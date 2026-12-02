import { mapRpcError, RoomBookApiError } from "../lib/errors";
import { getSupabaseClient } from "../lib/supabase";
import { buildVnIsoTimestamp } from "../lib/time";
import type { MyBooking } from "../types/roombook";

export interface CreateBookingInput {
  roomId: string;
  date: string;
  startHour: number;
  endHour: number;
  title: string;
}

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
