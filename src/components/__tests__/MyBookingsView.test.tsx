import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MyBooking, Room } from "../../types/roombook";
import { MyBookingsView } from "../MyBookingsView";

const ROOMS: Room[] = [
  { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  { id: "b", name: "Phòng B", capacity: 10, location: "Tầng 2", area: "Khu Thư viện, Tầng 2", sort_order: 2 },
];

const SAMPLE_MY_BOOKINGS: MyBooking[] = [
  {
    id: "bk-active",
    room_id: "a",
    user_id: "u-student",
    title: "Ôn tập React",
    start_at: "2026-12-06T09:00:00+07:00",
    end_at: "2026-12-06T11:00:00+07:00",
    status: "active",
    cancelled_at: null,
    cancelled_by: null,
    cancelled_by_role: null,
    cancel_reason: null,
    created_at: "2026-12-02T03:00:00Z",
    rooms: { name: "Phòng A", location: "Tầng 2", capacity: 6 },
  },
  {
    id: "bk-admin-cancelled",
    room_id: "b",
    user_id: "u-student",
    title: "Họp nhóm tuần 5",
    start_at: "2026-12-06T14:00:00+07:00",
    end_at: "2026-12-06T16:00:00+07:00",
    status: "cancelled",
    cancelled_at: "2026-12-03T01:00:00Z",
    cancelled_by: "u-admin",
    cancelled_by_role: "admin",
    cancel_reason: "Phòng bảo trì thiết bị",
    created_at: "2026-12-02T03:00:00Z",
    rooms: { name: "Phòng B", location: "Tầng 2", capacity: 10 },
  },
];

describe("MyBookingsView", () => {
  it("hides admin tab for student, shows Admin-cancelled badge/reason, and supports soft-cancel", async () => {
    const fetchMine = vi.fn().mockResolvedValue(SAMPLE_MY_BOOKINGS);
    const onCancelBooking = vi.fn().mockResolvedValue({
      ...SAMPLE_MY_BOOKINGS[0],
      status: "cancelled",
      cancelled_by_role: "student",
    });
    const onBookingChanged = vi.fn();

    render(
      <MyBookingsView
        rooms={ROOMS}
        isAdmin={false}
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchMine={fetchMine}
        fetchAllAdmin={vi.fn()}
        onCancelBooking={onCancelBooking}
        onBookingChanged={onBookingChanged}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Ôn tập React")).toBeInTheDocument();
    });

    expect(
      screen.queryByRole("tab", { name: /Quản lý tất cả lịch/i })
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Đã hủy bởi Admin/i)).toBeInTheDocument();
    expect(screen.getByText(/Phòng bảo trì thiết bị/i)).toBeInTheDocument();

    // Open confirm step and cancel own active booking
    fireEvent.click(screen.getByRole("button", { name: /Hủy lịch/i }));
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận hủy/i }));

    await waitFor(() => {
      expect(onCancelBooking).toHaveBeenCalledWith("bk-active", undefined);
      expect(onBookingChanged).toHaveBeenCalled();
    });
  });

  it("allows admin to switch to Quản lý tất cả lịch and pass optional cancel reason", async () => {
    const fetchMine = vi.fn().mockResolvedValue([]);
    const fetchAllAdmin = vi.fn().mockResolvedValue([SAMPLE_MY_BOOKINGS[0]]);
    const onCancelBooking = vi.fn().mockResolvedValue({
      ...SAMPLE_MY_BOOKINGS[0],
      status: "cancelled",
      cancelled_by_role: "admin",
      cancel_reason: "Lịch sự kiện khoa",
    });

    render(
      <MyBookingsView
        rooms={ROOMS}
        isAdmin
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchMine={fetchMine}
        fetchAllAdmin={fetchAllAdmin}
        onCancelBooking={onCancelBooking}
        onBookingChanged={vi.fn()}
      />
    );

    const adminTab = screen.getByRole("tab", { name: /Quản lý tất cả lịch/i });
    fireEvent.click(adminTab);

    await waitFor(() => {
      expect(screen.getByText("Ôn tập React")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Hủy lịch/i }));
    fireEvent.change(screen.getByLabelText(/Lý do hủy/i), {
      target: { value: "Lịch sự kiện khoa" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận hủy/i }));

    await waitFor(() => {
      expect(onCancelBooking).toHaveBeenCalledWith(
        "bk-active",
        "Lịch sự kiện khoa"
      );
    });
  });

  it("shows server rejection error and reloads list on stale cancel failure (Review Focus #5)", async () => {
    const fetchMine = vi.fn().mockResolvedValue([SAMPLE_MY_BOOKINGS[0]]);
    const onCancelBooking = vi.fn().mockRejectedValue({
      code: "22023",
      status: 400,
      message: "Không thể hủy lịch đã bắt đầu hoặc đã qua.",
    });

    render(
      <MyBookingsView
        rooms={ROOMS}
        isAdmin={false}
        now={new Date("2026-12-05T08:00:00+07:00")}
        fetchMine={fetchMine}
        fetchAllAdmin={vi.fn()}
        onCancelBooking={onCancelBooking}
        onBookingChanged={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Ôn tập React")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Hủy lịch/i }));
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận hủy/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /Không thể hủy lịch đã bắt đầu/i
      );
      expect(fetchMine).toHaveBeenCalledTimes(2);
    });
  });
});
