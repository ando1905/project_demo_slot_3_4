import { describe, expect, it } from "vitest";
import {
  buildVnIsoTimestamp,
  extractVnDateAndHour,
  getTodayVnDate,
  getVnDayBounds,
  isDateWithinBookingWindow,
  isSlotInPast,
  shiftVnDate,
} from "../time";

describe("VN timezone utilities (Asia/Ho_Chi_Minh)", () => {
  it("resolves VN date past midnight even when UTC is still previous day (Review Focus #1)", () => {
    // 2026-12-02T17:15:00Z is 2026-12-03 00:15:00 in Asia/Ho_Chi_Minh (+07:00)
    const now = new Date("2026-12-02T17:15:00Z");
    expect(getTodayVnDate(now)).toBe("2026-12-03");
  });

  it("shifts VN calendar dates cleanly across month boundaries", () => {
    expect(shiftVnDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftVnDate("2026-12-01", -1)).toBe("2026-11-30");
  });

  it("builds ISO-8601 timestamps with explicit +07:00 offset", () => {
    expect(buildVnIsoTimestamp("2026-12-03", 9)).toBe("2026-12-03T09:00:00+07:00");
    expect(buildVnIsoTimestamp("2026-12-03", 21)).toBe("2026-12-03T21:00:00+07:00");
  });

  it("returns exact VN day boundaries [00:00, next 00:00)", () => {
    expect(getVnDayBounds("2026-12-03")).toEqual({
      startIso: "2026-12-03T00:00:00+07:00",
      endIso: "2026-12-04T00:00:00+07:00",
    });
  });

  it("extracts VN date, hour, and minute from UTC timestamp", () => {
    // 02:30Z = 09:30 +07:00
    expect(extractVnDateAndHour("2026-12-03T02:30:00Z")).toEqual({
      date: "2026-12-03",
      hour: 9,
      minute: 30,
    });
  });

  it("marks slot as past at or after slot start time", () => {
    const now = new Date("2026-12-03T09:00:00+07:00");
    expect(isSlotInPast("2026-12-03", 9, now)).toBe(true);
    expect(isSlotInPast("2026-12-03", 8, now)).toBe(true);
    expect(isSlotInPast("2026-12-03", 10, now)).toBe(false);
  });

  it("enforces booking window from today up to +14 days", () => {
    const now = new Date("2026-12-03T10:00:00+07:00");
    expect(isDateWithinBookingWindow("2026-12-02", now)).toBe(false);
    expect(isDateWithinBookingWindow("2026-12-03", now)).toBe(true);
    expect(isDateWithinBookingWindow("2026-12-17", now)).toBe(true);
    expect(isDateWithinBookingWindow("2026-12-18", now)).toBe(false);
  });
});
