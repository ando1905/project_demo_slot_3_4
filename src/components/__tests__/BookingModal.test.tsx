import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { MyBooking, Room } from "../../types/roombook";
import { BookingModal } from "../BookingModal";

const ROOMS: Room[] = [
  { id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2", area: "Khu A, Tầng 2", sort_order: 1 },
  { id: "b", name: "Phòng B", capacity: 10, location: "Tầng 2", area: "Khu Thư viện, Tầng 2", sort_order: 2 },
];

const CREATED_BOOKING: MyBooking = {
  id: "bk-new",
  room_id: "a",
  user_id: "u-1",
  title: "Học nhóm React",
  start_at: "2026-12-05T09:00:00+07:00",
  end_at: "2026-12-05T11:00:00+07:00",
  status: "active",
  cancelled_at: null,
  cancelled_by: null,
  cancelled_by_role: null,
  cancel_reason: null,
  created_at: "2026-12-02T03:00:00Z",
};

describe("BookingModal", () => {
  it("prefills room, date, startHour, caps endHour at +3h/21:00, and submits cleanly", async () => {
    const onSubmitBooking = vi.fn().mockResolvedValue(CREATED_BOOKING);
    const onCreated = vi.fn();
    const onClose = vi.fn();

    render(
      <BookingModal
        open
        rooms={ROOMS}
        prefill={{ roomId: "a", date: "2026-12-05", startHour: 9 }}
        now={new Date("2026-12-05T08:00:00+07:00")}
        onClose={onClose}
        onSubmitBooking={onSubmitBooking}
        onCreated={onCreated}
      />
    );

    expect(screen.getByLabelText(/Phòng học/i)).toHaveValue("a");
    expect(screen.getByLabelText(/Ngày đặt/i)).toHaveValue("2026-12-05");
    expect(screen.getByLabelText(/Giờ bắt đầu/i)).toHaveValue("9");

    const endSelect = screen.getByLabelText(/Giờ kết thúc/i);
    const endOptions = Array.from(endSelect.querySelectorAll("option")).map(
      (opt) => opt.getAttribute("value")
    );
    expect(endOptions).toEqual(["10", "11", "12"]);

    fireEvent.change(endSelect, { target: { value: "11" } });
    fireEvent.change(screen.getByLabelText(/Mục đích buổi học/i), {
      target: { value: "Học nhóm React" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận đặt phòng/i }));

    await waitFor(() => {
      expect(onSubmitBooking).toHaveBeenCalledWith({
        roomId: "a",
        date: "2026-12-05",
        startHour: 9,
        endHour: 11,
        title: "Học nhóm React",
      });
      expect(onCreated).toHaveBeenCalledWith(CREATED_BOOKING);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("keeps modal open and shows conflict error on 409", async () => {
    const onSubmitBooking = vi.fn().mockRejectedValue({
      code: "23P01",
      status: 409,
      message: "conflict",
    });
    const onCreated = vi.fn();
    const onClose = vi.fn();

    render(
      <BookingModal
        open
        rooms={ROOMS}
        prefill={{ roomId: "a", date: "2026-12-05", startHour: 9 }}
        now={new Date("2026-12-05T08:00:00+07:00")}
        onClose={onClose}
        onSubmitBooking={onSubmitBooking}
        onCreated={onCreated}
      />
    );

    fireEvent.change(screen.getByLabelText(/Mục đích buổi học/i), {
      target: { value: "Ôn thi cuối kỳ" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận đặt phòng/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/trùng/i);
    });
    expect(onCreated).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("disables submit button while pending to prevent double-click race (Review Focus #4)", async () => {
    let resolvePending: ((b: MyBooking) => void) | undefined;
    const onSubmitBooking = vi.fn(
      () =>
        new Promise<MyBooking>((resolve) => {
          resolvePending = resolve;
        })
    );

    render(
      <BookingModal
        open
        rooms={ROOMS}
        prefill={{ roomId: "a", date: "2026-12-05", startHour: 9 }}
        now={new Date("2026-12-05T08:00:00+07:00")}
        onClose={vi.fn()}
        onSubmitBooking={onSubmitBooking}
        onCreated={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Mục đích buổi học/i), {
      target: { value: "Thảo luận đồ án" },
    });
    const submitBtn = screen.getByRole("button", { name: /Xác nhận đặt phòng/i });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(submitBtn).toBeDisabled();
    expect(onSubmitBooking).toHaveBeenCalledTimes(1);

    resolvePending?.(CREATED_BOOKING);
    await waitFor(() => {
      expect(onSubmitBooking).toHaveBeenCalledTimes(1);
    });
  });

  it("closes modal when pressing Escape", () => {
    const onClose = vi.fn();
    render(
      <BookingModal
        open
        rooms={ROOMS}
        prefill={{ roomId: "a", date: "2026-12-05", startHour: 9 }}
        now={new Date("2026-12-05T08:00:00+07:00")}
        onClose={onClose}
        onSubmitBooking={vi.fn()}
        onCreated={vi.fn()}
      />
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
