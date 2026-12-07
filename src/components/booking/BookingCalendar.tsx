import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  addMonths,
  buildMonthGrid,
  clampMonth,
  formatLongDate,
  formatMonthLabel,
  formatTime,
  makeMonth,
  MONTH_NAMES,
  monthBounds,
  monthNumber,
  WEEKDAY_SHORT,
  yearOf,
} from "../../utils/bookingSchedule";
import type { DayState } from "../../hooks/useServiceAvailability";

interface BookingCalendarProps {
  month: string;
  today: string;
  days: Record<string, DayState>;
  // How many times are chosen on each date (drives the coral marker).
  selectedCounts: Record<string, number>;
  maxMonthsAhead: number;
  onMonthChange: (month: string) => void;
  onSelectDate: (dateKey: string) => void;
  // Called when someone taps a date that can't be booked, so the page can
  // explain why (hover tooltips don't exist on touch screens).
  onBlockedDate: (message: string) => void;
}

type DayKind = "open" | "pending" | "closed" | "past" | "loading" | "error";

interface DayInfo {
  kind: DayKind;
  available: boolean;
  tip: string;
  summary: string;
}

function describeDay(key: string, today: string, state?: DayState): DayInfo {
  if (key < today) {
    return {
      kind: "past",
      available: false,
      tip: "This date has passed",
      summary: "unavailable, this date has passed",
    };
  }

  if (!state || state.status === "loading") {
    return {
      kind: "loading",
      available: false,
      tip: "Checking availability…",
      summary: "checking availability",
    };
  }

  if (state.status === "error") {
    return {
      kind: "error",
      available: false,
      tip: "Couldn't check this date. Try again later.",
      summary: "unavailable, could not check this date",
    };
  }

  if (state.free.length > 0) {
    const label = `Open ${formatTime(state.free[0].startMs)} – ${formatTime(state.free[state.free.length - 1].endMs)}`;
    return { kind: "open", available: true, tip: label, summary: label };
  }

  if (state.held.length > 0) {
    return {
      kind: "pending",
      available: false,
      tip: "All times are pending for other customers",
      summary: "unavailable, all times are pending for other customers",
    };
  }

  return {
    kind: "closed",
    available: false,
    tip: "No appointment times on this date",
    summary: "unavailable, no appointment times on this date",
  };
}

export function BookingCalendar({
  month,
  today,
  days,
  selectedCounts,
  maxMonthsAhead,
  onMonthChange,
  onSelectDate,
  onBlockedDate,
}: BookingCalendarProps) {
  const gridRef = useRef<HTMLDivElement>(null);

  const cells = buildMonthGrid(month);
  const { min, max } = monthBounds(today, maxMonthsAhead);
  const canGoBack = month > min;
  const canGoForward = month < max;

  // Only offer years and months that are still bookable.
  const years: number[] = [];
  for (let y = yearOf(min); y <= yearOf(max); y += 1) years.push(y);

  const year = yearOf(month);
  const monthOptions = MONTH_NAMES.map((name, index) => ({
    name,
    value: index + 1,
    key: makeMonth(year, index + 1),
  })).filter((option) => option.key >= min && option.key <= max);

  const upcoming = cells.filter(
    (key): key is string => key !== null && key >= today,
  );
  const allChecked =
    upcoming.length > 0 &&
    upcoming.every((key) => days[key] && days[key].status !== "loading");
  const monthIsEmpty =
    allChecked &&
    upcoming.every((key) => !describeDay(key, today, days[key]).available);

  // Arrow keys move between dates like a standard calendar grid.
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const step = steps[event.key];
    const current = (event.target as HTMLElement).dataset.date;

    if (step === undefined || !current) return;

    const target = cells[cells.indexOf(current) + step];
    if (!target) return;

    event.preventDefault();
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${target}"]`)
      ?.focus();
  }

  return (
    <div className="service-cal">
      <div className="service-cal-header">
        <button
          type="button"
          className="service-cal-nav"
          aria-label="Previous month"
          disabled={!canGoBack}
          onClick={() => onMonthChange(addMonths(month, -1))}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>

        <div className="service-cal-jump">
          <select
            aria-label="Month"
            value={monthNumber(month)}
            onChange={(event) =>
              onMonthChange(
                clampMonth(
                  makeMonth(year, Number(event.target.value)),
                  min,
                  max,
                ),
              )
            }
          >
            {monthOptions.map((option) => (
              <option key={option.key} value={option.value}>
                {option.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Year"
            value={year}
            onChange={(event) =>
              onMonthChange(
                // A new year opens on its first bookable month (January for
                // a future year), not on the month that was showing.
                clampMonth(makeMonth(Number(event.target.value), 1), min, max),
              )
            }
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="service-cal-nav"
          aria-label="Next month"
          disabled={!canGoForward}
          onClick={() => onMonthChange(addMonths(month, 1))}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <p className="service-cal-sr" aria-live="polite">
        {formatMonthLabel(month)}
      </p>

      <div className="service-cal-weekdays" aria-hidden="true">
        {WEEKDAY_SHORT.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>

      <div className="service-cal-grid" ref={gridRef} onKeyDown={handleKeyDown}>
        {cells.map((key, index) => {
          if (!key) {
            return (
              <span key={`blank-${index}`} className="service-cal-blank" />
            );
          }

          const info = describeDay(key, today, days[key]);
          const count = selectedCounts[key] ?? 0;
          const classes = [
            "service-cal-day",
            `is-${info.kind}`,
            info.available ? "is-available" : "is-unavailable",
            count > 0 ? "has-selection" : "",
            key === today ? "is-today" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const selectionText =
            count > 0
              ? `, ${count} ${count === 1 ? "time" : "times"} chosen`
              : "";

          return (
            <button
              key={key}
              type="button"
              className={classes}
              data-date={key}
              data-tip={info.tip}
              aria-disabled={!info.available}
              aria-label={`${formatLongDate(key)} ${key.slice(0, 4)}, ${info.summary}${selectionText}`}
              onClick={() => {
                if (info.available) onSelectDate(key);
                else onBlockedDate(`${formatLongDate(key)}: ${info.tip}.`);
              }}
            >
              <span aria-hidden="true">{Number(key.slice(8))}</span>
              {count > 0 && (
                <span className="service-cal-badge" aria-hidden="true">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {monthIsEmpty && (
        <p className="service-cal-empty">
          No dates are open this month. Try the next month.
        </p>
      )}

      <ul className="service-cal-legend" aria-label="Calendar key">
        <li>
          <span className="service-cal-key is-open" aria-hidden="true" /> Open
        </li>
        <li>
          <span className="service-cal-key is-chosen" aria-hidden="true" />{" "}
          Chosen
        </li>
        <li>
          <span className="service-cal-key is-pending" aria-hidden="true" />{" "}
          Pending
        </li>
        <li>
          <span className="service-cal-key is-closed" aria-hidden="true" />{" "}
          Unavailable
        </li>
      </ul>
    </div>
  );
}
