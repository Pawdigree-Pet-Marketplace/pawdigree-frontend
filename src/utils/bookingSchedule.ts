// Date and slot helpers for the service booking calendar.
// Everything is calculated in Kampala time (UTC+03:00, no daylight saving),
// so a customer's browser time zone never shifts a date or appointment.

export const KAMPALA_TZ = "Africa/Kampala";

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: KAMPALA_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: KAMPALA_TZ,
  hour: "numeric",
  minute: "2-digit",
});

const clockFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: KAMPALA_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const longDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

/** "YYYY-MM-DD" for a Date or ISO string, in Kampala time. */
export function toDateKey(value: Date | string): string {
  const parts = dateKeyFormatter.formatToParts(
    typeof value === "string" ? new Date(value) : value,
  );
  const v = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${v.year}-${v.month}-${v.day}`;
}

export function getKampalaToday(): string {
  return toDateKey(new Date());
}

// A date key at midday UTC. Midday avoids any edge-of-day rounding.
function keyToUtc(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

/** 0 = Monday ... 6 = Sunday. */
export function mondayFirstIndex(key: string): number {
  return (keyToUtc(key).getUTCDay() + 6) % 7;
}

export function monthOf(key: string): string {
  return key.slice(0, 7);
}

export function addMonths(month: string, count: number): string {
  const [year, m] = month.split("-").map(Number);
  const total = year * 12 + (m - 1) + count;
  const newYear = Math.floor(total / 12);
  const newMonth = (total % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, "0")}`;
}

export function datesInMonth(month: string): string[] {
  const [year, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

/** Monday-first month grid. Null cells pad the first and last weeks. */
export function buildMonthGrid(month: string): (string | null)[] {
  const dates = datesInMonth(month);
  const cells: (string | null)[] = [
    ...Array<null>(mondayFirstIndex(dates[0])).fill(null),
    ...dates,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function formatLongDate(key: string): string {
  return longDateFormatter.format(keyToUtc(key));
}

export function formatShortDate(key: string): string {
  return shortDateFormatter.format(keyToUtc(key));
}

export function formatMonthLabel(month: string): string {
  return monthFormatter.format(keyToUtc(`${month}-01`));
}

/** "9:00 AM" for an ISO string or a millisecond timestamp. */
export function formatTime(value: string | number): string {
  return timeFormatter.format(new Date(value)).replace(/\s/g, " ");
}

function minutesOfDay(iso: string): number {
  const parts = clockFormatter.formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function formatMinutes(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function byTime(a: string, b: string): number {
  return Date.parse(a) - Date.parse(b);
}

export interface SlotRange {
  startMs: number;
  endMs: number;
  count: number;
}

/** Merge back-to-back slots (2pm, 3pm, 4pm) into one range (2pm - 5pm). */
export function groupSlotRanges(times: string[], durationMin: number): SlotRange[] {
  const step = Math.max(1, durationMin) * 60_000;
  const ranges: SlotRange[] = [];

  [...times].sort(byTime).forEach((iso) => {
    const start = Date.parse(iso);
    const last = ranges[ranges.length - 1];

    if (last && last.endMs === start) {
      last.endMs += step;
      last.count += 1;
    } else {
      ranges.push({ startMs: start, endMs: start + step, count: 1 });
    }
  });

  return ranges;
}

export function formatRange(range: SlotRange): string {
  return `${formatTime(range.startMs)} – ${formatTime(range.endMs)}`;
}

/**
 * Weekly opening windows (Monday first), worked out from the open slots
 * across every loaded date. Using the union of all days means a slot that is
 * booked on one particular date does not punch a hole in the weekly hours.
 */
export function computeWeeklyHours(
  days: Record<string, string[]>,
  durationMin: number,
): string[][] {
  const starts: Set<number>[] = Array.from({ length: 7 }, () => new Set<number>());

  Object.entries(days).forEach(([key, times]) => {
    const index = mondayFirstIndex(key);
    times.forEach((iso) => starts[index].add(minutesOfDay(iso)));
  });

  return starts.map((set) => {
    const sorted = [...set].sort((a, b) => a - b);
    const windows: string[] = [];
    let from: number | null = null;
    let to = 0;

    sorted.forEach((minute) => {
      if (from !== null && minute === to) {
        to = minute + durationMin;
        return;
      }
      if (from !== null) windows.push(`${formatMinutes(from)} – ${formatMinutes(to)}`);
      from = minute;
      to = minute + durationMin;
    });

    if (from !== null) windows.push(`${formatMinutes(from)} – ${formatMinutes(to)}`);
    return windows;
  });
}

/* ------------------------------------------------------------------ */
/* Month bounds, money and duration helpers                            */
/* ------------------------------------------------------------------ */

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function yearOf(month: string): number {
  return Number(month.slice(0, 4));
}

export function monthNumber(month: string): number {
  return Number(month.slice(5, 7));
}

export function makeMonth(year: number, monthNo: number): string {
  return `${year}-${String(monthNo).padStart(2, "0")}`;
}

/** Earliest and latest month a customer may browse. */
export function monthBounds(today: string, monthsAhead: number) {
  const min = monthOf(today);
  return { min, max: addMonths(min, monthsAhead) };
}

/** Keep a "YYYY-MM" value inside [min, max]. Past months are never allowed. */
export function clampMonth(month: string, min: string, max: string): string {
  if (month < min) return min;
  if (month > max) return max;
  return month;
}

/** "1 hr", "3 hrs", "1 hr 30 min", "45 min". */
export function formatSpan(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (rest) return `${hours} hr ${rest} min`;
  return hours === 1 ? "1 hr" : `${hours} hrs`;
}

export function formatUGX(amount: number): string {
  return `UGX ${amount.toLocaleString("en-UG")}`;
}

/** "09:00" (24-hour, from the API) -> "9:00 AM". */
export function formatClock(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  return formatMinutes(hours * 60 + (minutes || 0));
}

/** "Mon - Sun" opening windows from the weekly-hours API, formatted for display. */
export function formatWeeklyWindows(
  windows: { start_time: string; end_time: string }[],
): string[] {
  return [...windows]
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
    .map((window) => `${formatClock(window.start_time)} – ${formatClock(window.end_time)}`);
}

/* ------------------------------------------------------------------ */
/* Free start times: intervals, typed times and Kampala timestamps     */
/* ------------------------------------------------------------------ */

const KAMPALA_OFFSET_MS = 3 * 60 * 60_000;

/** A stretch of time, in millisecond timestamps. */
export interface Interval {
  startMs: number;
  endMs: number;
}

/** Midnight of a date key plus some minutes, as a timestamp (Kampala time). */
export function kampalaMs(dateKey: string, minutes: number): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, month - 1, day, 0, minutes) - KAMPALA_OFFSET_MS;
}

/** "2026-12-10T14:00:00+03:00" for a timestamp. */
export function toKampalaIso(ms: number): string {
  return `${new Date(ms + KAMPALA_OFFSET_MS).toISOString().slice(0, 19)}+03:00`;
}

/** Sort and merge overlapping or touching intervals. */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => a.startMs - b.startMs);
  const merged: Interval[] = [];

  sorted.forEach((item) => {
    const last = merged[merged.length - 1];

    if (last && item.startMs <= last.endMs) {
      last.endMs = Math.max(last.endMs, item.endMs);
    } else {
      merged.push({ ...item });
    }
  });

  return merged;
}

/** Turn bookable start times into the stretches of free time they cover. */
export function intervalsFromStarts(times: string[], durationMin: number): Interval[] {
  const step = Math.max(1, durationMin) * 60_000;

  return mergeIntervals(
    times.map((iso) => ({ startMs: Date.parse(iso), endMs: Date.parse(iso) + step })),
  );
}

export function fitsInside(intervals: Interval[], startMs: number, endMs: number): boolean {
  return intervals.some((item) => startMs >= item.startMs && endMs <= item.endMs);
}

/** Free time with the given stretches taken out of it. */
export function subtractIntervals(free: Interval[], taken: Interval[]): Interval[] {
  let result = free.map((item) => ({ ...item }));

  taken.forEach((cut) => {
    result = result.flatMap((item) => {
      if (cut.endMs <= item.startMs || cut.startMs >= item.endMs) return [item];

      const pieces: Interval[] = [];
      if (cut.startMs > item.startMs) pieces.push({ startMs: item.startMs, endMs: cut.startMs });
      if (cut.endMs < item.endMs) pieces.push({ startMs: cut.endMs, endMs: item.endMs });
      return pieces;
    });
  });

  return result;
}

/** Drop anything before `fromMs` and any stretch shorter than `minMs`. */
export function clipFrom(intervals: Interval[], fromMs: number, minMs = 0): Interval[] {
  return intervals
    .map((item) => ({ startMs: Math.max(item.startMs, fromMs), endMs: item.endMs }))
    .filter((item) => item.endMs - item.startMs >= Math.max(minMs, 1));
}

export function formatInterval(item: Interval): string {
  return `${formatTime(item.startMs)} – ${formatTime(item.endMs)}`;
}

/**
 * Reads a typed time: "8", "8am", "8:45", "8.45", "12.30pm", "14:30", "0830".
 * Returns minutes since midnight. A bare hour from 1 to 11 could be morning or
 * afternoon, so both are returned and the caller picks the one that fits.
 */
export function parseTimeCandidates(input: string): number[] {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/([ap])\.?m\.?/g, "$1m")
    .replace(/(\d)\.(\d)/g, "$1:$2");

  const match = /^(\d{1,2}):?(\d{2})?(am|pm|a|p)?$/.exec(text) ?? /^(\d{1,2})(am|pm|a|p)?$/.exec(text);
  if (!match) return [];

  const hasMinutes = match.length === 4;
  const hour = Number(match[1]);
  const minute = hasMinutes ? Number(match[2] ?? 0) : 0;
  const suffix = (hasMinutes ? match[3] : match[2]) as string | undefined;

  if (minute > 59) return [];

  if (suffix) {
    if (hour < 1 || hour > 12) return [];
    const pm = suffix.startsWith("p");
    return [((hour % 12) + (pm ? 12 : 0)) * 60 + minute];
  }

  if (hour > 23) return [];
  if (hour === 0 || hour >= 13) return [hour * 60 + minute];
  if (hour === 12) return [12 * 60 + minute, minute];

  return [hour * 60 + minute, (hour + 12) * 60 + minute];
}