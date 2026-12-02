import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicBooking, Room } from "../../types/roombook";
import { DisplayView } from "../DisplayView";

const ROOMS: Room[] = [
  { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  { id: "b", name: "Phòng B", capacity: 10, location: "Tầng 2", area: "Khu Thư viện, Tầng 2", sort_order: 2 },
  { id: "c", name: "Phòng C", capacity: 4, location: "Tầng 3", area: "Khu Yên tĩnh, Tầng 3", sort_order: 3 },
];

const PUBLIC_BOOKINGS: PublicBooking[] = [
  {
    id: "bk-1",
    room_id: "a",
    title: "Thảo luận nhóm",
    start_at: "2026-12-03T10:00:00+07:00",
    end_at: "2026-12-03T12:00:00+07:00",
    is_mine: false,
  },
];

describe("DisplayView", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T10:30:00+07:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders all 3 public room cards without login and auto-refreshes every 30 seconds", async () => {
    const fetchBookings = vi.fn().mockResolvedValue(PUBLIC_BOOKINGS);

    render(
      <DisplayView
        rooms={ROOMS}
        fetchBookings={fetchBookings}
        onToggleFullscreen={vi.fn()}
        isFullscreen={false}
      />
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("Phòng A")).toBeInTheDocument();
    expect(screen.getByText("Phòng B")).toBeInTheDocument();
    expect(screen.getByText("Phòng C")).toBeInTheDocument();
    expect(screen.getByText("Đang sử dụng")).toBeInTheDocument();
    expect(screen.getAllByText("Đang trống")).toHaveLength(2);
    expect(screen.getByText("Thảo luận nhóm")).toBeInTheDocument();
    expect(fetchBookings).toHaveBeenCalledTimes(1);

    // Manual refresh triggers immediate reload
    fireEvent.click(screen.getByRole("button", { name: /Làm mới/i }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchBookings).toHaveBeenCalledTimes(2);

    // Auto-refresh after 30s
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fetchBookings).toHaveBeenCalledTimes(3);
  });
});
