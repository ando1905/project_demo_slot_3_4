import type { PublicBooking, Room } from "../types/roombook";
import { CLOSE_HOUR, extractVnDateAndHour, OPEN_HOUR } from "./time";

export type RoomLiveState = "occupied" | "available" | "closed";

export interface RoomDisplaySummary {
  room: Room;
  state: RoomLiveState;
  currentBooking: PublicBooking | null;
  remainingMinutes: number | null;
  availableUntilLabel: string | null;
  upcomingBookings: PublicBooking[];
}

export function computeRoomDisplayStatus(
  room: Room,
  dayBookings: PublicBooking[],
  now: Date
): RoomDisplaySummary {
  const nowMs = now.getTime();
  const { hour: nowHour } = extractVnDateAndHour(now.toISOString());

  const roomBookings = dayBookings
    .filter((b) => b.room_id === room.id)
    .slice()
    .sort(
      (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
    );

  const upcomingBookings = roomBookings
    .filter((b) => new Date(b.start_at).getTime() > nowMs)
    .slice(0, 3);

  if (nowHour < OPEN_HOUR || nowHour >= CLOSE_HOUR) {
    return {
      room,
      state: "closed",
      currentBooking: null,
      remainingMinutes: null,
      availableUntilLabel: null,
      upcomingBookings,
    };
  }

  const currentBooking =
    roomBookings.find((b) => {
      const startMs = new Date(b.start_at).getTime();
      const endMs = new Date(b.end_at).getTime();
      return startMs <= nowMs && nowMs < endMs;
    }) ?? null;

  if (currentBooking) {
    const endMs = new Date(currentBooking.end_at).getTime();
    const remainingMinutes = Math.max(1, Math.ceil((endMs - nowMs) / 60_000));
    return {
      room,
      state: "occupied",
      currentBooking,
      remainingMinutes,
      availableUntilLabel: null,
      upcomingBookings,
    };
  }

  const nextBooking = upcomingBookings[0];
  let availableUntilLabel = `Trống đến hết ngày (${String(CLOSE_HOUR).padStart(2, "0")}:00)`;
  if (nextBooking) {
    const nextStart = extractVnDateAndHour(nextBooking.start_at);
    availableUntilLabel = `Trống đến ${String(nextStart.hour).padStart(2, "0")}:${String(nextStart.minute).padStart(2, "0")}`;
  }

  return {
    room,
    state: "available",
    currentBooking: null,
    remainingMinutes: null,
    availableUntilLabel,
    upcomingBookings,
  };
}
