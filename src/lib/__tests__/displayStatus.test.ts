import { describe, expect, it } from "vitest";
import type { PublicBooking, Room } from "../../types/roombook";
import { computeRoomDisplayStatus } from "../displayStatus";

const ROOM_A: Room = {
  id: "a",
  name: "Phòng A",
  capacity: 6,
  location: "Tầng 2",
  area: "Khu A, Tầng 2",
  sort_order: 1,
};

const DAY_BOOKINGS: PublicBooking[] = [
  {
    id: "bk-1",
    room_id: "a",
    title: "Học nhóm React 3h",
    start_at: "2026-12-03T09:00:00+07:00",
    end_at: "2026-12-03T12:00:00+07:00",
    is_mine: false,
  },
  {
    id: "bk-2",
    room_id: "a",
    title: "Ôn thi thuật toán",
    start_at: "2026-12-03T13:00:00+07:00",
    end_at: "2026-12-03T14:00:00+07:00",
    is_mine: false,
  },
  {
    id: "bk-3",
    room_id: "a",
    title: "Thuyết trình nhóm",
    start_at: "2026-12-03T15:00:00+07:00",
    end_at: "2026-12-03T16:00:00+07:00",
    is_mine: false,
  },
  {
    id: "bk-4",
    room_id: "a",
    title: "Review sprint",
    start_at: "2026-12-03T17:00:00+07:00",
    end_at: "2026-12-03T18:00:00+07:00",
    is_mine: false,
  },
  {
    id: "bk-5",
    room_id: "a",
    title: "Họp cuối ngày",
    start_at: "2026-12-03T19:00:00+07:00",
    end_at: "2026-12-03T20:00:00+07:00",
    is_mine: false,
  },
];

describe("computeRoomDisplayStatus", () => {
  it("detects occupied state mid-way through a multi-hour booking and calculates remaining minutes (Review Focus #3)", () => {
    const summary = computeRoomDisplayStatus(
      ROOM_A,
      DAY_BOOKINGS,
      new Date("2026-12-03T10:30:00+07:00")
    );
    expect(summary.state).toBe("occupied");
    expect(summary.currentBooking?.id).toBe("bk-1");
    expect(summary.remainingMinutes).toBe(90);
    // Caps upcoming bookings to at most 3
    expect(summary.upcomingBookings).toHaveLength(3);
    expect(summary.upcomingBookings.map((b) => b.id)).toEqual([
      "bk-2",
      "bk-3",
      "bk-4",
    ]);
  });

  it("treats [start, end) boundary at 12:00 as available and shows next booking time", () => {
    const summary = computeRoomDisplayStatus(
      ROOM_A,
      DAY_BOOKINGS,
      new Date("2026-12-03T12:00:00+07:00")
    );
    expect(summary.state).toBe("available");
    expect(summary.currentBooking).toBeNull();
    expect(summary.availableUntilLabel).toBe("Trống đến 13:00");
  });

  it("shows available until 21:00 when no upcoming bookings remain", () => {
    const summary = computeRoomDisplayStatus(
      ROOM_A,
      [],
      new Date("2026-12-03T14:15:00+07:00")
    );
    expect(summary.state).toBe("available");
    expect(summary.availableUntilLabel).toBe("Trống đến hết ngày (21:00)");
  });

  it("returns closed state outside 07:00–21:00 VN operating hours", () => {
    const late = computeRoomDisplayStatus(
      ROOM_A,
      DAY_BOOKINGS,
      new Date("2026-12-03T21:30:00+07:00")
    );
    const early = computeRoomDisplayStatus(
      ROOM_A,
      DAY_BOOKINGS,
      new Date("2026-12-03T06:15:00+07:00")
    );
    expect(late.state).toBe("closed");
    expect(early.state).toBe("closed");
  });
});
