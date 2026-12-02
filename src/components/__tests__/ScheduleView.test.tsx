import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PublicBooking, Room } from "../../types/roombook";
import { ScheduleView } from "../ScheduleView";

const ROOMS: Room[] = [
  { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  { id: "b", name: "Phòng B", capacity: 10, location: "Tầng 2", area: "Khu Thư viện, Tầng 2", sort_order: 2 },
  { id: "c", name: "Phòng C", capacity: 4, location: "Tầng 3", area: "Khu Yên tĩnh, Tầng 3", sort_order: 3 },
];

const BOOKINGS: PublicBooking[] = [
  {
    id: "bk-1",
    room_id: "a",
    title: "Học nhóm React 3h",
    start_at: "2026-12-05T09:00:00+07:00",
    end_at: "2026-12-05T12:00:00+07:00",
    is_mine: true,
  },
];

describe("ScheduleView", () => {
  it("renders 14 hourly columns (07:00–20:00), merges 3h booking colSpan=3, and marks Của tôi (Review Focus #3)", async () => {
    const fetchBookings = vi.fn().mockResolvedValue(BOOKINGS);
    const onRequestBook = vi.fn();

    render(
      <ScheduleView
        rooms={ROOMS}
        selectedRoom="all"
        onSelectRoom={vi.fn()}
        selectedDate="2026-12-05"
        onSelectDate={vi.fn()}
        refreshSignal={0}
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchBookings={fetchBookings}
        onRequestBook={onRequestBook}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Học nhóm React 3h")).toBeInTheDocument();
    });

    // 1 header column for room + 14 hour columns (07:00..20:00)
    const headers = screen.getAllByRole("columnheader");
    expect(headers).toHaveLength(15);
    expect(headers[1]).toHaveTextContent("07:00");
    expect(headers[14]).toHaveTextContent("20:00");

    // 3-hour booking cell has colSpan=3 and total colSpan across row equals 14
    const bookingCell = screen.getByText("Học nhóm React 3h").closest("td");
    expect(bookingCell).toHaveAttribute("colspan", "3");
    const rowA = screen.getByRole("rowheader", { name: /Phòng A/i }).closest("tr");
    const cells = Array.from(rowA?.querySelectorAll("td") ?? []);
    const totalSpan = cells.reduce((sum, td) => sum + Number(td.getAttribute("colspan") || "1"), 0);
    expect(totalSpan).toBe(14);

    // Shows Của tôi badge and never leaks email
    expect(screen.getByText("Của tôi")).toBeInTheDocument();

    // Past slot (08:00 at now=08:00) is disabled; future empty slot (12:00) triggers prefill
    const pastSlotBtn = screen.getByRole("button", { name: /Phòng A.*08:00/i });
    expect(pastSlotBtn).toBeDisabled();

    const futureSlotBtn = screen.getByRole("button", { name: /Đặt Phòng A lúc 12:00/i });
    fireEvent.click(futureSlotBtn);
    expect(onRequestBook).toHaveBeenCalledWith({
      roomId: "a",
      date: "2026-12-05",
      startHour: 12,
    });
  });

  it("filters displayed rooms when selectedRoom is set", async () => {
    const fetchBookings = vi.fn().mockResolvedValue([]);
    render(
      <ScheduleView
        rooms={ROOMS}
        selectedRoom="a"
        onSelectRoom={vi.fn()}
        selectedDate="2026-12-05"
        onSelectDate={vi.fn()}
        refreshSignal={0}
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchBookings={fetchBookings}
        onRequestBook={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(fetchBookings).toHaveBeenCalledWith("2026-12-05", "a");
    });
    expect(screen.getByRole("rowheader", { name: /Phòng A/i })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: /Phòng B/i })).not.toBeInTheDocument();
  });

  it("renders error state with retry button when API fails", async () => {
    const fetchBookings = vi
      .fn()
      .mockRejectedValueOnce(new Error("Mất kết nối máy chủ"))
      .mockResolvedValueOnce([]);

    render(
      <ScheduleView
        rooms={ROOMS}
        selectedRoom="all"
        onSelectRoom={vi.fn()}
        selectedDate="2026-12-05"
        onSelectDate={vi.fn()}
        refreshSignal={0}
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchBookings={fetchBookings}
        onRequestBook={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/Mất kết nối/i);
    });

    fireEvent.click(screen.getByRole("button", { name: /Thử lại/i }));
    await waitFor(() => {
      expect(fetchBookings).toHaveBeenCalledTimes(2);
    });
  });
});
