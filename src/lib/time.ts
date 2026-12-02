export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";
export const OPEN_HOUR = 7;
export const CLOSE_HOUR = 21;
export const MAX_DURATION_HOURS = 3;
export const MAX_ADVANCE_DAYS = 14;

export const SCHEDULE_HOURS: readonly number[] = Array.from(
  { length: CLOSE_HOUR - OPEN_HOUR },
  (_, idx) => OPEN_HOUR + idx
);

const vnPartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: VN_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function getVnParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: number;
  minute: number;
} {
  const parts = vnPartsFormatter.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return {
    year,
    month,
    day,
    hour: rawHour === 24 ? 0 : rawHour,
    minute,
  };
}

export function getTodayVnDate(now: Date = new Date()): string {
  const { year, month, day } = getVnParts(now);
  return `${year}-${month}-${day}`;
}

export function shiftVnDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = utcDate.getUTCFullYear();
  const month = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildVnIsoTimestamp(dateStr: string, hour: number): string {
  const hh = String(hour).padStart(2, "0");
  return `${dateStr}T${hh}:00:00+07:00`;
}

export function getVnDayBounds(dateStr: string): {
  startIso: string;
  endIso: string;
} {
  return {
    startIso: `${dateStr}T00:00:00+07:00`,
    endIso: `${shiftVnDate(dateStr, 1)}T00:00:00+07:00`,
  };
}

export function extractVnDateAndHour(iso: string): {
  date: string;
  hour: number;
  minute: number;
} {
  const parsed = new Date(iso);
  const { year, month, day, hour, minute } = getVnParts(parsed);
  return {
    date: `${year}-${month}-${day}`,
    hour,
    minute,
  };
}

export function isSlotInPast(
  dateStr: string,
  hour: number,
  now: Date = new Date()
): boolean {
  const slotMs = new Date(buildVnIsoTimestamp(dateStr, hour)).getTime();
  return slotMs <= now.getTime();
}

export function isDateWithinBookingWindow(
  dateStr: string,
  now: Date = new Date()
): boolean {
  const today = getTodayVnDate(now);
  const maxDate = shiftVnDate(today, MAX_ADVANCE_DAYS);
  return dateStr >= today && dateStr <= maxDate;
}

export function formatVnDateLabel(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIMEZONE,
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatHourRange(startIso: string, endIso: string): string {
  const start = extractVnDateAndHour(startIso);
  const end = extractVnDateAndHour(endIso);
  const sh = `${String(start.hour).padStart(2, "0")}:${String(start.minute).padStart(2, "0")}`;
  const eh = `${String(end.hour).padStart(2, "0")}:${String(end.minute).padStart(2, "0")}`;
  return `${sh}–${eh}`;
}

export function formatVnClock(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(now);
}
