import { useCallback, useEffect, useState } from "react";
import { mapRpcError } from "../lib/errors";
import {
  extractVnDateAndHour,
  formatHourRange,
  formatVnDateLabel,
} from "../lib/time";
import {
  cancelBooking,
  fetchAllBookingsForAdmin,
  fetchMyBookings,
  type AdminBookingFilters,
  type BookingStatusFilter,
} from "../services/bookingService";
import type { MyBooking, Room } from "../types/roombook";

interface MyBookingsViewProps {
  rooms: Room[];
  isAdmin: boolean;
  now?: Date;
  fetchMine?: (status: BookingStatusFilter) => Promise<MyBooking[]>;
  fetchAllAdmin?: (filters: AdminBookingFilters) => Promise<MyBooking[]>;
  onCancelBooking?: (bookingId: string, reason?: string) => Promise<MyBooking>;
  onBookingChanged: () => void;
}

export function MyBookingsView({
  rooms,
  isAdmin,
  now,
  fetchMine = fetchMyBookings,
  fetchAllAdmin = fetchAllBookingsForAdmin,
  onCancelBooking = cancelBooking,
  onBookingChanged,
}: MyBookingsViewProps) {
  const [scopeTab, setScopeTab] = useState<"mine" | "admin">("mine");
  const [statusFilter, setStatusFilter] = useState<BookingStatusFilter>("all");
  const [adminRoomFilter, setAdminRoomFilter] = useState<string>("all");
  const [adminDateFilter, setAdminDateFilter] = useState<string>("");
  const [items, setItems] = useState<MyBooking[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>("");
  const [cancelError, setCancelError] = useState<string>("");
  const [actionMessage, setActionMessage] = useState<string>("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>("");
  const [cancelling, setCancelling] = useState<boolean>(false);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const activeScope = isAdmin ? scopeTab : "mine";

  const loadList = useCallback(async () => {
    if (activeScope === "admin") {
      return fetchAllAdmin({
        status: statusFilter,
        roomId: adminRoomFilter,
        date: adminDateFilter || undefined,
      });
    }
    return fetchMine(statusFilter);
  }, [
    activeScope,
    adminDateFilter,
    adminRoomFilter,
    fetchAllAdmin,
    fetchMine,
    statusFilter,
  ]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve()
      .then(() => {
        if (!cancelled) {
          setLoading(true);
          setLoadError("");
        }
        return loadList();
      })
      .then((data) => {
        if (!cancelled) {
          setItems(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(mapRpcError(err).message);
          setItems([]);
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
  }, [loadList, reloadTick]);

  const [renderNow] = useState(() => now ?? new Date());
  const effectiveNowMs = (now ?? renderNow).getTime();

  async function handleConfirmCancel(bookingId: string) {
    if (cancelling) return;
    setCancelling(true);
    setCancelError("");
    setActionMessage("");
    try {
      const reasonArg =
        activeScope === "admin" && cancelReason.trim()
          ? cancelReason.trim()
          : undefined;
      await onCancelBooking(bookingId, reasonArg);
      setConfirmId(null);
      setCancelReason("");
      setActionMessage("Đã hủy lịch thành công. Khung giờ đã mở lại.");
      setReloadTick((t) => t + 1);
      onBookingChanged();
    } catch (err) {
      setCancelError(mapRpcError(err).message);
      setConfirmId(null);
      setReloadTick((t) => t + 1);
    } finally {
      setCancelling(false);
    }
  }

  function resolveRoomName(booking: MyBooking): string {
    if (booking.rooms?.name) return booking.rooms.name;
    return rooms.find((r) => r.id === booking.room_id)?.name ?? booking.room_id;
  }

  return (
    <div className="rb-my-bookings">
      <div className="rb-subpage-head">
        <div className="rb-eyebrow">
          <span className="rb-eyebrow-line" />
          <span>Quản lý lịch hẹn</span>
        </div>
        <h1>
          {activeScope === "admin" ? "Quản lý tất cả lịch (Admin)" : "Lịch của tôi"}
        </h1>
        <p>
          Xem lại các lịch đã đặt và hủy mềm trước giờ bắt đầu. Khung giờ sau
          khi hủy sẽ mở lại ngay cho sinh viên khác đặt.
        </p>
      </div>

      {isAdmin && (
        <div className="rb-mode-tabs" role="tablist" aria-label="Phạm vi quản lý">
          <button
            type="button"
            role="tab"
            aria-selected={activeScope === "mine"}
            className={`rb-chip ${activeScope === "mine" ? "active" : ""}`}
            onClick={() => {
              setScopeTab("mine");
              setConfirmId(null);
            }}
          >
            Lịch của tôi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeScope === "admin"}
            className={`rb-chip ${activeScope === "admin" ? "active" : ""}`}
            onClick={() => {
              setScopeTab("admin");
              setConfirmId(null);
            }}
          >
            Quản lý tất cả lịch
          </button>
        </div>
      )}

      <div className="rb-toolbar">
        <div className="rb-filter-group" role="group" aria-label="Lọc trạng thái">
          {(
            [
              ["all", "Tất cả"],
              ["active", "Đang hoạt động"],
              ["cancelled", "Đã hủy"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={`rb-chip ${statusFilter === val ? "active" : ""}`}
              onClick={() => setStatusFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>

        {activeScope === "admin" && (
          <div className="rb-date-bar">
            <select
              aria-label="Lọc phòng (Admin)"
              className="rb-date-input"
              value={adminRoomFilter}
              onChange={(e) => setAdminRoomFilter(e.target.value)}
            >
              <option value="all">Tất cả phòng</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Lọc ngày (Admin)"
              className="rb-date-input"
              value={adminDateFilter}
              onChange={(e) => setAdminDateFilter(e.target.value)}
            />
            {adminDateFilter && (
              <button
                type="button"
                className="rb-chip"
                onClick={() => setAdminDateFilter("")}
              >
                Bỏ lọc ngày
              </button>
            )}
          </div>
        )}
      </div>

      {actionMessage && (
        <div className="rb-notice" role="status">
          <span>{actionMessage}</span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setActionMessage("")}
          >
            ×
          </button>
        </div>
      )}

      {(cancelError || loadError) && (
        <div className="rb-alert-error" role="alert">
          <span>{cancelError || loadError}</span>
          <button
            type="button"
            className="rb-btn rb-btn-navy"
            onClick={() => {
              setCancelError("");
              setReloadTick((t) => t + 1);
            }}
          >
            Tải lại danh sách
          </button>
        </div>
      )}

      {loading ? (
        <div className="rb-empty-box">Đang tải danh sách lịch...</div>
      ) : items.length === 0 ? (
        <div className="rb-empty-box">
          Không có lịch đặt nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="rb-booking-list">
          {items.map((item) => {
            const startInfo = extractVnDateAndHour(item.start_at);
            const canCancel =
              item.status === "active" &&
              new Date(item.start_at).getTime() > effectiveNowMs;
            const isConfirming = confirmId === item.id;

            return (
              <article key={item.id} className="rb-booking-card">
                <div className="rb-booking-card-main">
                  <div className="rb-booking-badges">
                    <span
                      className={`rb-status-pill ${item.status === "active" ? "is-active" : "is-cancelled"}`}
                    >
                      {item.status === "active" ? "Đang hoạt động" : "Đã hủy"}
                    </span>
                    <span className="rb-tag">{resolveRoomName(item)}</span>
                    {item.status === "cancelled" &&
                      item.cancelled_by_role === "admin" && (
                        <span className="rb-admin-cancel-badge">
                          Đã hủy bởi Admin
                        </span>
                      )}
                  </div>

                  <h3>{item.title}</h3>
                  <p className="rb-booking-time">
                    {formatVnDateLabel(startInfo.date)} ·{" "}
                    <strong>{formatHourRange(item.start_at, item.end_at)}</strong>
                  </p>

                  {item.cancel_reason && (
                    <p className="rb-cancel-reason">
                      Lý do hủy: {item.cancel_reason}
                    </p>
                  )}
                </div>

                {canCancel && !isConfirming && (
                  <div className="rb-booking-actions">
                    <button
                      type="button"
                      className="rb-btn rb-btn-ghost"
                      onClick={() => {
                        setConfirmId(item.id);
                        setCancelReason("");
                      }}
                    >
                      Hủy lịch
                    </button>
                  </div>
                )}

                {isConfirming && (
                  <div className="rb-confirm-box">
                    <p>
                      Bạn chắc chắn muốn hủy lịch <strong>{item.title}</strong>?
                    </p>
                    {activeScope === "admin" && (
                      <label className="rb-field">
                        <span>Lý do hủy (tùy chọn)</span>
                        <input
                          type="text"
                          value={cancelReason}
                          maxLength={200}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Ví dụ: Phòng bảo trì thiết bị..."
                        />
                      </label>
                    )}
                    <div className="rb-modal-actions">
                      <button
                        type="button"
                        className="rb-btn rb-btn-ghost"
                        onClick={() => setConfirmId(null)}
                        disabled={cancelling}
                      >
                        Giữ lại
                      </button>
                      <button
                        type="button"
                        className="rb-btn rb-btn-danger"
                        onClick={() => void handleConfirmCancel(item.id)}
                        disabled={cancelling}
                      >
                        {cancelling ? "Đang hủy..." : "Xác nhận hủy"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
