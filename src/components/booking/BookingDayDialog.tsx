import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Clock3, Info, Pencil, X } from "lucide-react";

import {
  clipFrom,
  fitsInside,
  formatInterval,
  formatLongDate,
  formatSpan,
  formatTime,
  formatUGX,
  kampalaMs,
  parseTimeCandidates,
  subtractIntervals,
  type Interval,
} from "../../utils/bookingSchedule";
import { entryEndMs, type BookingEntry } from "../../utils/bookingSelection";
import type { DayState } from "../../hooks/useServiceAvailability";
import { useFeedback } from "../feedback";

export interface NewBookingTime {
  startMs: number;
  count: number;
}

interface BookingDayDialogProps {
  dateKey: string;
  state?: DayState;
  // Times already chosen on this date.
  entries: BookingEntry[];
  slotMinutes: number;
  // Service price for one session. Null when the price isn't a number.
  unitPrice: number | null;
  // How many more times this booking can take.
  remainingSlots: number;
  onAdd: (time: NewBookingTime) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onRetry: () => void;
  onClose: () => void;
}

// Round "now" up so a start time is never in the past.
function roundUpToFiveMinutes(ms: number): number {
  return Math.ceil(ms / 300_000) * 300_000;
}

const MAX_PILLS = 8;

// Suggested start times inside the open stretches: the opening time of each
// stretch, then every half hour (or every hour when there are many).
function suggestStarts(open: Interval[], sessionMs: number): number[] {
  const HALF_HOUR = 30 * 60_000;
  const starts: number[] = [];

  open.forEach((item) => {
    const last = item.endMs - sessionMs;
    if (last < item.startMs) return;

    starts.push(item.startMs);

    for (
      let at = Math.ceil(item.startMs / HALF_HOUR) * HALF_HOUR;
      at <= last;
      at += HALF_HOUR
    ) {
      if (at > item.startMs) starts.push(at);
    }
  });

  const unique = [...new Set(starts)].sort((a, b) => a - b);
  if (unique.length <= MAX_PILLS) return unique;

  const hourly = unique.filter((ms) => ms % 3_600_000 === 0);
  return (hourly.length >= 2 ? hourly : unique).slice(0, MAX_PILLS);
}

/**
 * Popup for one date. Pick a suggested start time or type any time inside the
 * provider's open hours, then add it. It is built to fit on screen without
 * scrolling: the action buttons are always in view.
 */
export function BookingDayDialog({
  dateKey,
  state,
  entries,
  slotMinutes,
  unitPrice,
  remainingSlots,
  onAdd,
  onRemove,
  onClear,
  onRetry,
  onClose,
}: BookingDayDialogProps) {
  const titleId = useId();
  const timeId = useId();
  const hintId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);

  const [timeText, setTimeText] = useState("");
  const [touched, setTouched] = useState(false);
  const feedback = useFeedback();
  // True while the "that time can't be added" popup is open, so Escape closes
  // only that popup and not this one underneath.
  const noticeOpen = useRef(false);

  useEffect(() => {
    closeRef.current = onClose;
  });

  // Focus handling: move focus in, trap Tab, close on Escape, lock page scroll,
  // and hand focus back to the date that opened the popup.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = dialogRef.current;

    const focusable = () =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              "button:not(:disabled), select:not(:disabled), textarea:not(:disabled), input:not(:disabled)",
            ),
          )
        : [];

    (timeRef.current ?? focusable()[0])?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (noticeOpen.current) return;
        event.stopPropagation();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const items = focusable();
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, []);

  const sessionMs = slotMinutes * 60_000;
  // "Now" is read once when the popup opens, so times in the past stay hidden.
  const [nowMs] = useState(() => Date.now());
  const ready = state?.status === "ready" ? state : null;

  // Time still free to start a session: open time, minus the past, minus the
  // times already chosen on this date.
  const open = useMemo(() => {
    if (!ready) return [];

    const taken = entries.map((entry) => ({
      startMs: entry.startMs,
      endMs: entryEndMs(entry, slotMinutes),
    }));

    return clipFrom(
      subtractIntervals(ready.free, taken),
      roundUpToFiveMinutes(nowMs),
      sessionMs,
    );
  }, [ready, entries, slotMinutes, sessionMs, nowMs]);

  // Read what was typed. A bare "2" could be 2 AM or 2 PM: use the one that fits.
  const candidates = parseTimeCandidates(timeText);
  const options = candidates.map((minutes) => {
    const startMs = kampalaMs(dateKey, minutes);
    return { startMs, endMs: startMs + sessionMs };
  });
  // Stretches inside the day that are not free and not just pending: they
  // are booked by someone (the gaps between the free stretches).
  const bookedGaps = useMemo(() => {
    if (!ready) return [];

    const free = [...ready.free].sort((a, b) => a.startMs - b.startMs);
    const gaps: { startMs: number; endMs: number }[] = [];

    for (let i = 1; i < free.length; i += 1) {
      const gap = { startMs: free[i - 1].endMs, endMs: free[i].startMs };
      const isHeld = ready.held.some(
        (item) => item.startMs <= gap.startMs && item.endMs >= gap.endMs,
      );

      if (gap.endMs > gap.startMs && !isHeld) gaps.push(gap);
    }

    return gaps;
  }, [ready]);

  const fitting = options.find((option) =>
    fitsInside(open, option.startMs, option.endMs),
  );

  // The latest start in each open stretch.
  const startRanges = open.map((item) => ({
    from: item.startMs,
    to: item.endMs - sessionMs,
  }));

  // Why a typed time does not fit, said plainly.
  function explainClash(startMs: number, endMs: number): string {
    const label = formatTime(startMs);
    const overlaps = (item: { startMs: number; endMs: number }) =>
      startMs < item.endMs && endMs > item.startMs;

    const mine = entries
      .map((entry) => ({
        startMs: entry.startMs,
        endMs: entryEndMs(entry, slotMinutes),
      }))
      .find(overlaps);
    if (mine) {
      return `${label} overlaps ${formatInterval(mine)}, which you already chose for this day.`;
    }

    const held = ready?.held.find(overlaps);
    if (held) {
      return `${label} overlaps ${formatInterval(held)}, which is waiting for the provider's review.`;
    }

    const booked = bookedGaps.find(overlaps);
    if (booked) {
      return `${label} overlaps ${formatInterval(booked)}, which is already booked.`;
    }

    return `${label} doesn't work: a ${formatSpan(slotMinutes)} session has to finish inside the open hours.`;
  }

  const timeProblem = !timeText.trim()
    ? "Pick a start time above, or type one."
    : candidates.length === 0
      ? "Enter a time like 11:00 AM, 2:30 PM or 14:30."
      : !fitting
        ? explainClash(options[0].startMs, options[0].endMs)
        : "";

  const showTimeProblem = touched && Boolean(timeProblem);
  const limitReached = remainingSlots <= 0;
  const picks = useMemo(
    () => suggestStarts(open, sessionMs),
    [open, sessionMs],
  );

  // The open hours of the day, as one line.
  const openLine = useMemo(() => {
    if (!ready) return "";

    const all = [
      ...subtractIntervals(
        ready.free,
        entries.map((entry) => ({
          startMs: entry.startMs,
          endMs: entryEndMs(entry, slotMinutes),
        })),
      ),
    ].sort((a, b) => a.startMs - b.startMs);

    return all.map(formatInterval).join(" · ");
  }, [ready, entries, slotMinutes]);

  function addCurrent(): boolean {
    setTouched(true);

    if (timeProblem || !fitting || limitReached) {
      if (timeProblem) {
        noticeOpen.current = true;
        void feedback
          .alert({
            title: "That time can't be added",
            description: timeProblem,
            variant: "warning",
          })
          .then(() => {
            noticeOpen.current = false;
          });
      }
      return false;
    }

    onAdd({ startMs: fitting.startMs, count: 1 });
    setTimeText("");
    setTouched(false);
    timeRef.current?.focus();
    return true;
  }

  // Done never loses a time that was picked but not added yet.
  function handleDone() {
    if (timeText.trim()) {
      if (addCurrent()) onClose();
      return;
    }

    onClose();
  }

  // Load a chosen time back into the form to change it.
  function handleEdit(entry: BookingEntry) {
    onRemove(entry.id);
    setTimeText(formatTime(entry.startMs));
    setTouched(false);
    timeRef.current?.focus();
  }

  const selectedStart = fitting?.startMs ?? null;

  return createPortal(
    <div
      className="service-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="service-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="service-dialog-header">
          <div>
            <p className="service-dialog-eyebrow">Choose your time</p>
            <h3 id={titleId}>{formatLongDate(dateKey)}</h3>
          </div>

          <button
            type="button"
            className="service-dialog-close"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="service-dialog-body">
          {!state || state.status === "loading" ? (
            <p className="service-booking-loading">Loading times…</p>
          ) : state.status === "error" ? (
            <div className="service-booking-empty">
              <p>We couldn't load times for this date.</p>
              <button
                type="button"
                className="service-times-retry"
                onClick={onRetry}
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <p className="service-day-open">
                <Clock3 size={16} aria-hidden="true" />
                <span>
                  {openLine ? (
                    <>
                      Open <strong>{openLine}</strong>
                    </>
                  ) : (
                    "Nothing left on this date"
                  )}
                </span>
                <small>{formatSpan(slotMinutes)} per session</small>
              </p>

              {ready && ready.held.length > 0 && (
                <p className="service-day-note">
                  <Info size={14} aria-hidden="true" />
                  {ready.held.map(formatInterval).join(" · ")} is pending for
                  another customer and may open up again.
                </p>
              )}

              {bookedGaps.length > 0 && (
                <p className="service-day-note">
                  <Info size={14} aria-hidden="true" />
                  {bookedGaps.map(formatInterval).join(" · ")} is already
                  booked.
                </p>
              )}

              {picks.length > 0 && (
                <div className="service-day-pickwrap">
                  <p className="service-day-label" id={`${timeId}-picks`}>
                    Pick a start time
                  </p>

                  <div
                    className="service-day-picks"
                    role="group"
                    aria-labelledby={`${timeId}-picks`}
                  >
                    {picks.map((ms) => (
                      <button
                        key={ms}
                        type="button"
                        className={ms === selectedStart ? "is-selected" : ""}
                        aria-pressed={ms === selectedStart}
                        disabled={limitReached}
                        onClick={() => {
                          setTimeText(formatTime(ms));
                          setTouched(true);
                        }}
                      >
                        {formatTime(ms)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="service-day-time">
                <label htmlFor={timeId}>
                  {picks.length > 0 ? "Or type any start time" : "Start time"}
                </label>

                <input
                  ref={timeRef}
                  id={timeId}
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="e.g. 10:30 AM"
                  value={timeText}
                  disabled={limitReached}
                  aria-invalid={showTimeProblem}
                  aria-describedby={hintId}
                  onChange={(event) => setTimeText(event.target.value)}
                  onBlur={() => timeText.trim() && setTouched(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addCurrent();
                    }
                  }}
                />

                <p
                  id={hintId}
                  className={
                    fitting ? "service-day-hint is-ok" : "service-day-hint"
                  }
                >
                  {fitting
                    ? `${formatTime(fitting.startMs)} – ${formatTime(fitting.endMs)}${
                        unitPrice !== null ? ` · ${formatUGX(unitPrice)}` : ""
                      }`
                    : startRanges.length > 0
                      ? `Start anywhere ${startRanges
                          .map((item) =>
                            item.from === item.to
                              ? `at ${formatTime(item.from)}`
                              : `from ${formatTime(item.from)} to ${formatTime(item.to)}`,
                          )
                          .join(", or ")}.`
                      : "No room left on this date."}
                </p>
              </div>

              <div className="service-day-chosen">
                <div className="service-day-chosen-head">
                  <h4>Chosen for this day</h4>
                  {entries.length > 0 && (
                    <button type="button" onClick={onClear}>
                      Clear this day
                    </button>
                  )}
                </div>

                {entries.length > 0 ? (
                  <ul>
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        <strong>
                          {formatTime(entry.startMs)} –{" "}
                          {formatTime(entryEndMs(entry, slotMinutes))}
                        </strong>

                        {unitPrice !== null && (
                          <b>{formatUGX(unitPrice * entry.count)}</b>
                        )}

                        <button
                          type="button"
                          aria-label={`Edit ${formatTime(entry.startMs)}`}
                          onClick={() => handleEdit(entry)}
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Remove ${formatTime(entry.startMs)}`}
                          onClick={() => onRemove(entry.id)}
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="service-day-chosen-empty">
                    Times you add will show up here.
                  </p>
                )}
              </div>

              {limitReached && (
                <p className="service-day-limit" role="status">
                  You've reached the limit for one booking. Remove a time to add
                  another.
                </p>
              )}
            </>
          )}
        </div>

        <div className="service-dialog-footer">
          <button
            type="button"
            className="service-day-add"
            disabled={limitReached || !ready}
            onClick={() => addCurrent()}
          >
            Add this time
          </button>

          <button
            type="button"
            className="service-dialog-done"
            onClick={handleDone}
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
