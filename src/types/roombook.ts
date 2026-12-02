export type UserRole = "student" | "admin";

export type BookingStatus = "active" | "cancelled";

export type AppView =
  | "overview"
  | "schedule"
  | "my-bookings"
  | "display"
  | "learning";

export interface Room {
  id: string;
  name: string;
  capacity: number;
  location: string;
  area: string;
  sort_order: number;
}

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface PublicBooking {
  id: string;
  room_id: string;
  title: string;
  start_at: string;
  end_at: string;
  is_mine: boolean;
}

export interface MyBooking {
  id: string;
  room_id: string;
  user_id: string;
  title: string;
  start_at: string;
  end_at: string;
  status: BookingStatus;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancelled_by_role: UserRole | null;
  cancel_reason: string | null;
  created_at: string;
  rooms?: {
    name: string;
    location: string;
    capacity: number;
  } | null;
}

export interface BookingPrefill {
  roomId: string;
  date: string;
  startHour: number;
}

export type MappedHttpStatus = 400 | 401 | 403 | 404 | 409 | 500;

export interface MappedApiError {
  status: MappedHttpStatus;
  code: string;
  message: string;
}
