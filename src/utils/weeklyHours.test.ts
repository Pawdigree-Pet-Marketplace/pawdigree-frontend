import { describe, expect, it } from "vitest";
import { sortWeekdayEntries } from "./weeklyHours";

describe("sortWeekdayEntries", () => {
  it("sorts all seven weekdays from Monday to Sunday", () => {
    const entries: [string, string][] = [
      ["Friday", "08:00 - 17:00"],
      ["Monday", "09:00 - 18:00"],
      ["Sunday", "Closed"],
      ["Tuesday", "08:00 - 16:00"],
      ["Saturday", "10:00 - 15:00"],
      ["Thursday", "09:00 - 17:00"],
      ["Wednesday", "08:00 - 17:00"],
    ];

    expect(sortWeekdayEntries(entries).map(([day]) => day)).toEqual([
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ]);
  });

  it("preserves the original values", () => {
    const entries: [string, unknown][] = [
      ["Sunday", { is_open: false }],
      ["Monday", { is_open: true, open: "08:00", close: "16:00" }],
    ];

    expect(sortWeekdayEntries(entries)).toEqual([
      ["Monday", { is_open: true, open: "08:00", close: "16:00" }],
      ["Sunday", { is_open: false }],
    ]);
  });

  it("handles different capitalisation and whitespace", () => {
    const entries: [string, string][] = [
      [" sunday ", "Closed"],
      ["MONDAY", "08:00 - 16:00"],
      ["Wednesday", "09:00 - 17:00"],
    ];

    expect(sortWeekdayEntries(entries).map(([day]) => day)).toEqual([
      "MONDAY",
      "Wednesday",
      " sunday ",
    ]);
  });

  it("preserves unrecognised entries after weekdays", () => {
    const entries: [string, string][] = [
      ["Holiday", "Closed"],
      ["Sunday", "Closed"],
      ["Monday", "08:00 - 16:00"],
    ];

    expect(sortWeekdayEntries(entries).map(([day]) => day)).toEqual([
      "Monday",
      "Sunday",
      "Holiday",
    ]);
  });
});
