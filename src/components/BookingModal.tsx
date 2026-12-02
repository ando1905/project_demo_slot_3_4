import { useEffect, useState, type FormEvent } from "react";
import { mapRpcError } from "../lib/errors";
import {
  CLOSE_HOUR,
  getTodayVnDate,
  MAX_ADVANCE_DAYS,
  MAX_DURATION_HOURS,
  OPEN_HOUR,
  SCHEDULE_HOURS,
  shiftVnDate,
} from "../lib/time";
import {
  createBooking,
  type CreateBookingInput,
} from "../services/bookingService";
import type { BookingPrefill, MyBooking, Room } from "../types/roombook";

interface BookingModalProps {
  open: boolean;
  rooms: Room[];
  prefill: BookingPrefill | null;
  now?: Date;
  onClose: () => void;
  onSubmitBooking?: (input: CreateBookingInput) => Promise<MyBooking>;
  onCreated: (booking: MyBooking) => void;
}

function getValidEndHours(startHour: number): number[] {
  const maxEnd = Math.min(CLOSE_HOUR, startHour + MAX_DURATION_HOURS);
  const list: number[] = [];
  for (let h = startHour + 1; h <= maxEnd; h += 1) {
    list.push(h);
  }
  return list;
}

export function BookingModal({
  open,
  rooms,
  prefill,
  now,
  onClose,
  onSubmitBooking = createBooking,
  onCreated,
}: BookingModalProps) {
  if (!open) return null;
  const formKey = prefill
    ? `${prefill.roomId}-${prefill.date}-${prefill.startHour}`
    : "default";

  return (
    <BookingModalBody
      key={formKey}
      rooms={rooms}
      prefill={prefill}
      now={now}
      onClose={onClose}
      onSubmitBooking={onSubmitBooking}
      onCreated={onCreated}
    />
  );
}

function BookingModalBody({
  rooms,
  prefill,
  now,
  onClose,
  onSubmitBooking,
  onCreated,
}: Omit<BookingModalProps, "open"> & {
  onSubmitBooking: (input: CreateBookingInput) => Promise<MyBooking>;
}) {
  const [todayVn] = useState(() => getTodayVnDate(now ?? new Date()));
  const maxDateVn = shiftVnDate(todayVn, MAX_ADVANCE_DAYS);

  const initialStart = prefill?.startHour ?? OPEN_HOUR;
  const [roomId, setRoomId] = useState(prefill?.roomId ?? rooms[0]?.id ?? "a");
  const [date, setDate] = useState(prefill?.date ?? todayVn);
  const [startHour, setStartHour] = useState(initialStart);
  const [endHour, setEndHour] = useState(
    Math.min(CLOSE_HOUR, initialStart + 1)
  );
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  const endHours = getValidEndHours(startHour);
  const safeEndHour = endHours.includes(endHour) ? endHour : endHours[0];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage("");

    const trimmed = title.trim();
    if (trimmed.length < 3 || trimmed.length > 80) {
      setErrorMessage("Mục đích buổi học phải từ 3 đến 80 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const booking = await onSubmitBooking({
        roomId,
        date,
        startHour,
        endHour: safeEndHour,
        title: trimmed,
      });
      onCreated(booking);
      onClose();
    } catch (err) {
      setErrorMessage(mapRpcError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="rb-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rb-booking-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="rb-modal">
        <div className="rb-modal-head">
          <div>
            <span className="rb-tag">Đặt phòng học nhóm</span>
            <h2 id="rb-booking-title">Tạo lịch đặt phòng</h2>
          </div>
          <button
            type="button"
            className="rb-modal-close"
            aria-label="Đóng hộp thoại đặt phòng"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </div>

        <form className="rb-form" onSubmit={handleSubmit}>
          <label className="rb-field">
            <span>Phòng học</span>
            <select
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              disabled={submitting}
            >
              {rooms.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.capacity} chỗ · {item.location}
                </option>
              ))}
            </select>
          </label>

          <label className="rb-field">
            <span>Ngày đặt</span>
            <input
              type="date"
              value={date}
              min={todayVn}
              max={maxDateVn}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <div className="rb-field-row">
            <label className="rb-field">
              <span>Giờ bắt đầu</span>
              <select
                value={String(startHour)}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setStartHour(nextStart);
                  const validEnds = getValidEndHours(nextStart);
                  if (!validEnds.includes(endHour)) {
                    setEndHour(validEnds[0]);
                  }
                }}
                disabled={submitting}
              >
                {SCHEDULE_HOURS.map((h) => (
                  <option key={h} value={String(h)}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>

            <label className="rb-field">
              <span>Giờ kết thúc</span>
              <select
                value={String(safeEndHour)}
                onChange={(e) => setEndHour(Number(e.target.value))}
                disabled={submitting}
              >
                {endHours.map((h) => (
                  <option key={h} value={String(h)}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="rb-field">
            <span>Mục đích buổi học</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Học nhóm React, Chuẩn bị thuyết trình..."
              minLength={3}
              maxLength={80}
              disabled={submitting}
              required
            />
          </label>

          {errorMessage && (
            <div className="rb-alert-error" role="alert">
              {errorMessage}
            </div>
          )}

          <div className="rb-modal-actions">
            <button
              type="button"
              className="rb-btn rb-btn-ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rb-btn rb-btn-navy"
              disabled={submitting}
            >
              {submitting ? "Đang lưu lịch..." : "Xác nhận đặt phòng"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
