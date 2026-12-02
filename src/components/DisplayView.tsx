import { useCallback, useEffect, useState } from "react";
import { computeRoomDisplayStatus } from "../lib/displayStatus";
import { mapRpcError } from "../lib/errors";
import {
  formatHourRange,
  formatVnClock,
  formatVnDateLabel,
  getTodayVnDate,
} from "../lib/time";
import { fetchPublicBookingsByDate } from "../services/scheduleService";
import type { PublicBooking, Room } from "../types/roombook";

const REFRESH_INTERVAL_MS = 30_000;

interface DisplayViewProps {
  rooms: Room[];
  roomsError?: string;
  fetchBookings?: (dateStr: string) => Promise<PublicBooking[]>;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export function DisplayView({
  rooms,
  roomsError,
  fetchBookings = fetchPublicBookingsByDate,
  isFullscreen,
  onToggleFullscreen,
}: DisplayViewProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [bookings, setBookings] = useState<PublicBooking[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadToday = useCallback(async () => {
    const currentNow = new Date();
    const todayVn = getTodayVnDate(currentNow);
    try {
      const data = await fetchBookings(todayVn);
      setBookings(data);
      setErrorMessage("");
      setLastUpdated(new Date());
    } catch (err) {
      setErrorMessage(mapRpcError(err).message);
    } finally {
      setLoading(false);
    }
  }, [fetchBookings]);

  useEffect(() => {
    void loadToday();
    const refreshId = window.setInterval(() => {
      void loadToday();
    }, REFRESH_INTERVAL_MS);

    const clockId = window.setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(clockId);
    };
  }, [loadToday]);

  const todayStr = getTodayVnDate(now);
  const summaries = rooms.map((r) => computeRoomDisplayStatus(r, bookings, now));

  return (
    <section
      className={`rb-display-view ${isFullscreen ? "is-fullscreen" : ""}`}
      aria-label="Bảng tin trạng thái phòng học công khai"
    >
      <div className="rb-display-head">
        <div>
          <div className="rb-eyebrow">
            <span className="rb-eyebrow-line" />
            <span>RoomBook Display · Trạng thái trực tiếp</span>
          </div>
          <h1>Bảng trạng thái phòng học</h1>
          <p className="rb-display-date">
            {formatVnDateLabel(todayStr)} · Giờ hoạt động 07:00–21:00
            (Asia/Ho_Chi_Minh)
          </p>
        </div>

        <div className="rb-display-controls">
          <div className="rb-display-clock" aria-label="Đồng hồ giờ Việt Nam">
            {formatVnClock(now)}
          </div>
          <div className="rb-display-actions">
            <button
              type="button"
              className="rb-btn rb-btn-ghost"
              onClick={() => void loadToday()}
            >
              Làm mới
            </button>
            <button
              type="button"
              className="rb-btn rb-btn-navy"
              onClick={onToggleFullscreen}
            >
              {isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            </button>
          </div>
          {lastUpdated && (
            <span className="rb-display-updated">
              Cập nhật lúc {formatVnClock(lastUpdated)} · Tự làm mới mỗi 30 giây
            </span>
          )}
        </div>
      </div>

      {(roomsError || errorMessage) && (
        <div className="rb-alert-error" role="alert">
          <span>{roomsError || errorMessage}</span>
          <button
            type="button"
            className="rb-btn rb-btn-navy"
            onClick={() => void loadToday()}
          >
            Thử lại
          </button>
        </div>
      )}

      {loading && rooms.length === 0 ? (
        <div className="rb-empty-box">Đang tải trạng thái phòng...</div>
      ) : (
        <div className="rb-display-grid">
          {summaries.map((item) => (
            <article
              key={item.room.id}
              className={`rb-display-card state-${item.state}`}
            >
              <div className="rb-display-card-top">
                <div>
                  <h2>{item.room.name}</h2>
                  <p className="rb-display-loc">
                    {item.room.capacity} chỗ · {item.room.area}
                  </p>
                </div>
                <span className={`rb-live-badge state-${item.state}`}>
                  {item.state === "occupied"
                    ? "Đang sử dụng"
                    : item.state === "available"
                      ? "Đang trống"
                      : "Ngoài giờ hoạt động"}
                </span>
              </div>

              <div className="rb-display-now">
                {item.state === "occupied" && item.currentBooking && (
                  <>
                    <div className="rb-display-now-title">
                      {item.currentBooking.title}
                    </div>
                    <div className="rb-display-now-meta">
                      {formatHourRange(
                        item.currentBooking.start_at,
                        item.currentBooking.end_at
                      )}{" "}
                      · Còn khoảng {item.remainingMinutes} phút
                    </div>
                  </>
                )}

                {item.state === "available" && (
                  <>
                    <div className="rb-display-now-title">Sẵn sàng sử dụng</div>
                    <div className="rb-display-now-meta">
                      {item.availableUntilLabel}
                    </div>
                  </>
                )}

                {item.state === "closed" && (
                  <>
                    <div className="rb-display-now-title">
                      Ngoài khung giờ hoạt động
                    </div>
                    <div className="rb-display-now-meta">
                      Mở cửa từ 07:00 đến 21:00 hằng ngày
                    </div>
                  </>
                )}
              </div>

              <div className="rb-display-upcoming">
                <h3>Lịch sắp tới hôm nay</h3>
                {item.upcomingBookings.length === 0 ? (
                  <p className="rb-display-none">
                    Chưa có lịch sắp tới trong hôm nay.
                  </p>
                ) : (
                  <ul>
                    {item.upcomingBookings.map((bk) => (
                      <li key={bk.id}>
                        <span className="rb-upcoming-time">
                          {formatHourRange(bk.start_at, bk.end_at)}
                        </span>
                        <span className="rb-upcoming-title">{bk.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
