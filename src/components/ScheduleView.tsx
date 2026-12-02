import { useCallback, useEffect, useState, type ReactNode } from "react";
import { mapRpcError } from "../lib/errors";
import {
  CLOSE_HOUR,
  extractVnDateAndHour,
  formatHourRange,
  formatVnDateLabel,
  getTodayVnDate,
  isDateWithinBookingWindow,
  isSlotInPast,
  OPEN_HOUR,
  SCHEDULE_HOURS,
  shiftVnDate,
} from "../lib/time";
import { fetchPublicBookingsByDate } from "../services/scheduleService";
import type { BookingPrefill, PublicBooking, Room } from "../types/roombook";

const COLOR_BY_ROOM: Record<string, string> = {
  a: "mint",
  b: "blue",
  c: "sand",
};

interface ScheduleViewProps {
  rooms: Room[];
  roomsError?: string;
  onRetryRooms?: () => void;
  selectedRoom: string;
  onSelectRoom: (roomId: string) => void;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  refreshSignal: number;
  now?: Date;
  notice?: string;
  onDismissNotice?: () => void;
  fetchBookings?: (dateStr: string, roomId?: string) => Promise<PublicBooking[]>;
  onRequestBook: (prefill: BookingPrefill) => void;
}

export function ScheduleView({
  rooms,
  roomsError,
  onRetryRooms,
  selectedRoom,
  onSelectRoom,
  selectedDate,
  onSelectDate,
  refreshSignal,
  now,
  notice,
  onDismissNotice,
  fetchBookings = fetchPublicBookingsByDate,
  onRequestBook,
}: ScheduleViewProps) {
  const [bookings, setBookings] = useState<PublicBooking[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [retryTick, setRetryTick] = useState<number>(0);

  const loadBookings = useCallback(async () => {
    const data = await fetchBookings(
      selectedDate,
      selectedRoom === "all" ? undefined : selectedRoom
    );
    return data;
  }, [fetchBookings, selectedDate, selectedRoom]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setErrorMessage("");
        }
        return loadBookings();
      })
      .then((data) => {
        if (!cancelled) {
          setBookings(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(mapRpcError(err).message);
          setBookings([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadBookings, refreshSignal, retryTick]);

  const effectiveNow = now ?? new Date();
  const todayVn = getTodayVnDate(effectiveNow);
  const maxDateVn = shiftVnDate(todayVn, 14);
  const dateBookable = isDateWithinBookingWindow(selectedDate, effectiveNow);

  const visibleRooms = rooms.filter(
    (item) => selectedRoom === "all" || item.id === selectedRoom
  );

  function renderRoomCells(roomItem: Room): ReactNode[] {
    const roomBookings = bookings.filter((b) => b.room_id === roomItem.id);
    const cells: ReactNode[] = [];
    let hour = OPEN_HOUR;

    while (hour < CLOSE_HOUR) {
      const match = roomBookings.find((b) => {
        const start = extractVnDateAndHour(b.start_at);
        return start.date === selectedDate && start.hour === hour;
      });

      if (match) {
        const start = extractVnDateAndHour(match.start_at);
        const end = extractVnDateAndHour(match.end_at);
        const span = Math.max(
          1,
          Math.min(CLOSE_HOUR - hour, end.hour - start.hour)
        );
        const color = match.is_mine
          ? "violet"
          : (COLOR_BY_ROOM[roomItem.id] ?? "mint");

        cells.push(
          <td key={`${roomItem.id}-${hour}`} colSpan={span}>
            <div className={`rb-slot ${color}`}>
              <div className="rb-slot-head">
                <strong>{match.title}</strong>
                {match.is_mine && (
                  <span className="rb-mine-badge">Của tôi</span>
                )}
              </div>
              <small>{formatHourRange(match.start_at, match.end_at)}</small>
            </div>
          </td>
        );
        hour += span;
      } else {
        const currentHour = hour;
        const past =
          !dateBookable || isSlotInPast(selectedDate, currentHour, effectiveNow);
        const labelHour = `${String(currentHour).padStart(2, "0")}:00`;
        cells.push(
          <td key={`${roomItem.id}-${currentHour}`}>
            <button
              type="button"
              className={`rb-empty-slot-btn ${past ? "is-past" : ""}`}
              disabled={past}
              aria-label={
                past
                  ? `${roomItem.name} khung ${labelHour} đã qua hoặc ngoài phạm vi đặt`
                  : `Đặt ${roomItem.name} lúc ${labelHour}`
              }
              onClick={() =>
                onRequestBook({
                  roomId: roomItem.id,
                  date: selectedDate,
                  startHour: currentHour,
                })
              }
            >
              {past ? "—" : "+ Đặt"}
            </button>
          </td>
        );
        hour += 1;
      }
    }

    return cells;
  }

  function handleQuickBook() {
    const firstRoomId =
      selectedRoom !== "all" ? selectedRoom : (rooms[0]?.id ?? "a");
    const firstAvailableHour =
      SCHEDULE_HOURS.find(
        (h) => !isSlotInPast(selectedDate, h, effectiveNow)
      ) ?? OPEN_HOUR;
    onRequestBook({
      roomId: firstRoomId,
      date: dateBookable ? selectedDate : todayVn,
      startHour: firstAvailableHour,
    });
  }

  return (
    <div className="rb-schedule-view">
      <div className="rb-subpage-head">
        <div className="rb-eyebrow">
          <span className="rb-eyebrow-line" />
          <span>Lịch đặt phòng trực tiếp · Asia/Ho_Chi_Minh</span>
        </div>
        <h1>Lịch phòng học</h1>
        <p>
          Khung giờ hoạt động 07:00–21:00 (slot chẵn 1 giờ, tối đa 3 giờ/lượt).
          Bấm trực tiếp ô trống để đặt phòng.
        </p>
      </div>

      <div className="rb-toolbar">
        <div
          className="rb-filter-group"
          role="group"
          aria-label="Lọc theo phòng"
        >
          <button
            type="button"
            className={`rb-chip ${selectedRoom === "all" ? "active" : ""}`}
            onClick={() => onSelectRoom("all")}
          >
            Tất cả phòng
          </button>
          {rooms.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`rb-chip ${selectedRoom === item.id ? "active" : ""}`}
              onClick={() => onSelectRoom(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="rb-date-bar">
          <button
            type="button"
            className="rb-chip"
            aria-label="Ngày hôm trước"
            onClick={() => onSelectDate(shiftVnDate(selectedDate, -1))}
          >
            ← Trước
          </button>
          <button
            type="button"
            className={`rb-chip ${selectedDate === todayVn ? "active" : ""}`}
            onClick={() => onSelectDate(todayVn)}
          >
            Hôm nay
          </button>
          <button
            type="button"
            className="rb-chip"
            aria-label="Ngày hôm sau"
            onClick={() => onSelectDate(shiftVnDate(selectedDate, 1))}
          >
            Sau →
          </button>
          <input
            type="date"
            aria-label="Chọn ngày xem lịch"
            className="rb-date-input"
            value={selectedDate}
            min={shiftVnDate(todayVn, -30)}
            max={maxDateVn}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
          />
          <button
            type="button"
            className="rb-btn rb-btn-navy"
            onClick={handleQuickBook}
            disabled={rooms.length === 0}
          >
            Đặt phòng ngay
          </button>
        </div>
      </div>

      {notice && (
        <div className="rb-notice" role="status">
          <span>{notice}</span>
          {onDismissNotice && (
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={onDismissNotice}
            >
              ×
            </button>
          )}
        </div>
      )}

      {roomsError && (
        <div className="rb-alert-error" role="alert">
          <span>{roomsError}</span>
          {onRetryRooms && (
            <button
              type="button"
              className="rb-btn rb-btn-navy"
              onClick={onRetryRooms}
            >
              Thử tải lại danh sách phòng
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="rb-alert-error" role="alert">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="rb-btn rb-btn-navy"
            onClick={() => setRetryTick((t) => t + 1)}
          >
            Thử lại
          </button>
        </div>
      )}

      <div className="rb-table-card">
        <div className="rb-table-meta">
          <strong>{formatVnDateLabel(selectedDate)}</strong>
          <span>
            {loading
              ? "Đang tải lịch từ Supabase..."
              : bookings.length === 0
                ? "Chưa có lịch nào trong ngày này — tất cả khung giờ hợp lệ đều đang trống."
                : `${bookings.length} lịch đang hoạt động trong ngày`}
          </span>
        </div>

        <div className="rb-table-wrap">
          <table className="rb-table rb-table-live">
            <caption>
              Lịch phòng trực tiếp — hai lịch liền kề [start, end) được phép;
              chỉ hiển thị thông tin công khai
            </caption>
            <thead>
              <tr>
                <th scope="col" className="rb-sticky-col">
                  Phòng / giờ
                </th>
                {SCHEDULE_HOURS.map((hour) => (
                  <th scope="col" key={hour}>
                    {String(hour).padStart(2, "0")}:00
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRooms.map((item) => (
                <tr key={item.id}>
                  <th scope="row" className="rb-sticky-col">
                    <strong>{item.name}</strong>
                    <small>
                      {item.capacity} chỗ · {item.location}
                    </small>
                  </th>
                  {renderRoomCells(item)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rb-panel-grid">
        <article className="rb-panel">
          <h3>Luồng đặt phòng</h3>
          <p>
            Chọn ngày → Bấm ô trống → Nhập mục đích &amp; thời lượng (1–3 giờ) →
            Lưu trực tiếp vào Supabase PostgreSQL → Reload vẫn giữ nguyên.
          </p>
        </article>
        <article className="rb-panel">
          <h3>Quy tắc chống trùng &amp; quyền hủy</h3>
          <p>
            Không trùng lịch cùng phòng (kể cả khi 2 người bấm cùng lúc). Hai
            lịch liền kề được phép. Chỉ chủ lịch hoặc Admin mới được hủy trước
            giờ bắt đầu.
          </p>
        </article>
      </div>
    </div>
  );
}
