const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24H_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const TIME_12H_RE = /^(1[0-2]|0?[1-9]):([0-5]\d)\s*(am|pm)$/i;

export type ParsedTime = {
  hours: number;
  minutes: number;
};

/**
 * Parses a strict `YYYY-MM-DD` string into a local-time `Date` without UTC offset shifts.
 * Returns `null` for malformed strings or invalid calendar dates (e.g. `2026-02-31`).
 */
export function parseIsoDateLocal(value: string | null | undefined): Date | null {
  if (!value) return null;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Formats a `Date` into `YYYY-MM-DD` using local calendar fields.
 */
export function formatIsoDateLocal(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parses either a 24-hour (`"16:30"`, `"8:05"`) or 12-hour (`"4:30 PM"`, `"12:00 AM"`)
 * time string into `{ hours: 0..23, minutes: 0..59 }`. Returns `null` if invalid.
 */
export function parseTimeString(value: string | null | undefined): ParsedTime | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const match24 = TIME_24H_RE.exec(trimmed);
  if (match24) {
    return {
      hours: Number(match24[1]),
      minutes: Number(match24[2]),
    };
  }

  const match12 = TIME_12H_RE.exec(trimmed);
  if (match12) {
    const rawHour = Number(match12[1]);
    const minutes = Number(match12[2]);
    const period = match12[3].toLowerCase();

    let hours = rawHour;
    if (period === "am") {
      hours = rawHour === 12 ? 0 : rawHour;
    } else {
      hours = rawHour === 12 ? 12 : rawHour + 12;
    }

    return { hours, minutes };
  }

  return null;
}

/**
 * Formats 24-hour hours (`0..23`) and minutes (`0..59`) as strict `"HH:MM"`.
 */
export function formatTime24h(hours: number, minutes: number): string {
  const clampedHours = Math.max(0, Math.min(23, Math.floor(hours)));
  const clampedMinutes = Math.max(0, Math.min(59, Math.floor(minutes)));
  return `${String(clampedHours).padStart(2, "0")}:${String(clampedMinutes).padStart(2, "0")}`;
}

/**
 * Formats a time string or `ParsedTime` into human-friendly 12-hour display (e.g. `"4:00 PM"`).
 * Returns `""` if the value is missing or invalid.
 */
export function formatTime12h(value: string | ParsedTime | null | undefined): string {
  if (!value) return "";
  const parsed = typeof value === "string" ? parseTimeString(value) : value;
  if (
    !parsed ||
    !Number.isFinite(parsed.hours) ||
    !Number.isFinite(parsed.minutes) ||
    parsed.hours < 0 ||
    parsed.hours > 23 ||
    parsed.minutes < 0 ||
    parsed.minutes > 59
  ) {
    return "";
  }

  const period = parsed.hours >= 12 ? "PM" : "AM";
  const hour12 = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  const minutes = String(Math.floor(parsed.minutes)).padStart(2, "0");
  return `${hour12}:${minutes} ${period}`;
}

/**
 * Combines a local `YYYY-MM-DD` date string and optional time string into a local `Date`.
 * If `timeValue` is missing or unparseable, defaults to `00:00`.
 */
export function parseDateTimeLocal(
  dateValue: string | null | undefined,
  timeValue?: string | null
): Date | null {
  const date = parseIsoDateLocal(dateValue);
  if (!date) return null;

  const parsedTime = parseTimeString(timeValue);
  if (parsedTime) {
    date.setHours(parsedTime.hours, parsedTime.minutes, 0, 0);
  } else {
    date.setHours(0, 0, 0, 0);
  }

  return date;
}

/**
 * Formats a date string and optional time string for display inside a Date & Time input.
 */
export function formatDateTimeDisplay(
  dateValue: string,
  timeValue?: string | null,
  format: "12h" | "24h" = "12h"
): string {
  const trimmedDate = dateValue.trim();
  if (!trimmedDate) return "";

  const trimmedTime = timeValue?.trim() ?? "";
  if (!trimmedTime) return trimmedDate;

  const parsedTime = parseTimeString(trimmedTime);
  if (!parsedTime) {
    return `${trimmedDate} · ${trimmedTime}`;
  }

  const formattedTime =
    format === "24h"
      ? formatTime24h(parsedTime.hours, parsedTime.minutes)
      : formatTime12h(parsedTime);
  return `${trimmedDate} · ${formattedTime}`;
}
