import { describe, expect, it } from "vitest";
import {
  formatDateTimeDisplay,
  formatIsoDateLocal,
  formatTime12h,
  formatTime24h,
  parseDateTimeLocal,
  parseIsoDateLocal,
  parseTimeString,
} from "@/lib/utils/dateInput";

describe("lib/utils/dateInput", () => {
  it("parses valid YYYY-MM-DD dates in local time without UTC shifts", () => {
    const parsed = parseIsoDateLocal("2026-05-18");
    expect(parsed).not.toBeNull();
    expect(parsed!.getFullYear()).toBe(2026);
    expect(parsed!.getMonth()).toBe(4);
    expect(parsed!.getDate()).toBe(18);
    expect(formatIsoDateLocal(parsed!)).toBe("2026-05-18");
  });

  it("handles leap days and trims surrounding whitespace", () => {
    const leap = parseIsoDateLocal(" 2024-02-29 ");
    expect(leap).not.toBeNull();
    expect(formatIsoDateLocal(leap!)).toBe("2024-02-29");
    expect(parseIsoDateLocal("2025-02-29")).toBeNull();
  });

  it("rejects empty, malformed, and impossible calendar dates", () => {
    expect(parseIsoDateLocal("")).toBeNull();
    expect(parseIsoDateLocal(null)).toBeNull();
    expect(parseIsoDateLocal(undefined)).toBeNull();
    expect(parseIsoDateLocal("2026-02-31")).toBeNull();
    expect(parseIsoDateLocal("2026-13-01")).toBeNull();
    expect(parseIsoDateLocal("2026/05/18")).toBeNull();
    expect(parseIsoDateLocal("not-a-date")).toBeNull();
  });

  it("parses 24-hour and 12-hour time strings accurately", () => {
    expect(parseTimeString("00:00")).toEqual({ hours: 0, minutes: 0 });
    expect(parseTimeString("08:05")).toEqual({ hours: 8, minutes: 5 });
    expect(parseTimeString("16:30")).toEqual({ hours: 16, minutes: 30 });
    expect(parseTimeString("23:59")).toEqual({ hours: 23, minutes: 59 });
    expect(parseTimeString("8:05")).toEqual({ hours: 8, minutes: 5 });

    expect(parseTimeString("12:00 AM")).toEqual({ hours: 0, minutes: 0 });
    expect(parseTimeString("12:30 PM")).toEqual({ hours: 12, minutes: 30 });
    expect(parseTimeString("4:05 pm")).toEqual({ hours: 16, minutes: 5 });
    expect(parseTimeString("9:15 AM")).toEqual({ hours: 9, minutes: 15 });
  });

  it("rejects invalid time strings", () => {
    expect(parseTimeString("")).toBeNull();
    expect(parseTimeString(null)).toBeNull();
    expect(parseTimeString("24:00")).toBeNull();
    expect(parseTimeString("13:00 PM")).toBeNull();
    expect(parseTimeString("0:00 AM")).toBeNull();
    expect(parseTimeString("TBA")).toBeNull();
  });

  it("formats times in 24-hour and 12-hour formats", () => {
    expect(formatTime24h(8, 5)).toBe("08:05");
    expect(formatTime24h(16, 30)).toBe("16:30");
    expect(formatTime12h("00:00")).toBe("12:00 AM");
    expect(formatTime12h("12:30")).toBe("12:30 PM");
    expect(formatTime12h("16:05")).toBe("4:05 PM");
    expect(formatTime12h({ hours: 9, minutes: 5 })).toBe("9:05 AM");
    expect(formatTime12h("TBA")).toBe("");
  });

  it("parses combined local date and time strings", () => {
    const dt24 = parseDateTimeLocal("2026-05-18", "16:30");
    expect(dt24).not.toBeNull();
    expect(dt24!.getFullYear()).toBe(2026);
    expect(dt24!.getMonth()).toBe(4);
    expect(dt24!.getDate()).toBe(18);
    expect(dt24!.getHours()).toBe(16);
    expect(dt24!.getMinutes()).toBe(30);

    const dt12 = parseDateTimeLocal("2026-05-18", "4:15 PM");
    expect(dt12!.getHours()).toBe(16);
    expect(dt12!.getMinutes()).toBe(15);

    const dtDateOnly = parseDateTimeLocal("2026-05-18");
    expect(dtDateOnly!.getHours()).toBe(0);
    expect(dtDateOnly!.getMinutes()).toBe(0);

    expect(parseDateTimeLocal("bad-date", "16:30")).toBeNull();
  });

  it("formats date-time display strings with 12h, 24h, and legacy fallbacks", () => {
    expect(formatDateTimeDisplay("", "16:00")).toBe("");
    expect(formatDateTimeDisplay("2026-05-18", "")).toBe("2026-05-18");
    expect(formatDateTimeDisplay("2026-05-18", "16:00")).toBe("2026-05-18 · 4:00 PM");
    expect(formatDateTimeDisplay("2026-05-18", "16:00", "24h")).toBe("2026-05-18 · 16:00");
    expect(formatDateTimeDisplay("2026-05-18", "TBA")).toBe("2026-05-18 · TBA");
  });
});
