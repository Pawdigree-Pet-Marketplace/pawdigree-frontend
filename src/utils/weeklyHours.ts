// Weekly opening hours a vendor sets when adding a service.
// weekday: 0 = Monday ... 6 = Sunday. Times are 24-hour "HH:MM" in Kampala time.

export interface AvailabilityWindow {
  weekday: number;
  start_time: string;
  end_time: string;
}

export const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const DEFAULT_WINDOW = { start_time: "09:00", end_time: "17:00" } as const;

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Returns the first problem with the opening hours, or "" when they are valid.
 * A service must have at least one window, every window must be long enough
 * to fit one session, and windows on the same day must not overlap.
 */
export function validateWeeklyHours(
  windows: AvailabilityWindow[],
  durationMinutes: number,
): string {
  if (windows.length === 0) {
    return "Add opening hours for at least one day so customers can book this service.";
  }

  for (const window of windows) {
    const label = WEEKDAY_LABELS[window.weekday];

    if (!window.start_time || !window.end_time) {
      return `${label}: enter both a start and an end time.`;
    }

    const length = toMinutes(window.end_time) - toMinutes(window.start_time);

    if (length <= 0) {
      return `${label}: the end time must be after the start time.`;
    }

    if (durationMinutes > 0 && length < durationMinutes) {
      return `${label}: the opening hours must be at least ${durationMinutes} minutes long to fit one session.`;
    }
  }

  for (let day = 0; day < 7; day += 1) {
    const sorted = windows
      .filter((window) => window.weekday === day)
      .sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));

    for (let i = 1; i < sorted.length; i += 1) {
      if (toMinutes(sorted[i].start_time) < toMinutes(sorted[i - 1].end_time)) {
        return `${WEEKDAY_LABELS[day]}: opening hours overlap. Change one of them.`;
      }
    }
  }

  return "";
}
/**
 * Sorts business-hour entries Monday through Sunday without changing their values.
 * Unrecognised keys are preserved after the recognised weekdays.
 */
export function sortWeekdayEntries<T>(
  entries: [string, T][],
): [string, T][] {
  const weekdayOrder = new Map(
    WEEKDAY_LABELS.map((day, index) => [day.toLowerCase(), index]),
  );

  return entries
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((a, b) => {
      const dayA = weekdayOrder.get(a.entry[0].trim().toLowerCase());
      const dayB = weekdayOrder.get(b.entry[0].trim().toLowerCase());

      if (dayA === undefined && dayB === undefined) {
        return a.originalIndex - b.originalIndex;
      }
      if (dayA === undefined) return 1;
      if (dayB === undefined) return -1;

      return dayA - dayB;
    })
    .map(({ entry }) => entry);
}
