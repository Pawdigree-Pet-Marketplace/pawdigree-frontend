import { useCallback, useEffect, useRef, useState } from "react";

import { fetchServiceAvailableTimes } from "../services/bookings/bookingApi";
import { fetchAvailabilityRange } from "../services/bookings/bookingBulkApi";
import { isMissingEndpoint } from "../services/bookings/bookingErrors";
import {
  byTime,
  datesInMonth,
  intervalsFromStarts,
  mergeIntervals,
  type Interval,
} from "../utils/bookingSchedule";

export type DayState =
  | { status: "loading" }
  | {
      status: "ready";
      // Times a customer can book right now.
      times: string[];
      // Times held by another customer's pending request (shown, not bookable).
      pending: string[];
      // Free stretches where a session can start at any minute and still fit.
      free: Interval[];
      // Stretches held by another customer's pending request.
      held: Interval[];
      duration: number;
    }
  | { status: "error" };

function windowsToIntervals(
  windows: { start_at: string; end_at: string }[] | undefined,
): Interval[] | null {
  if (!Array.isArray(windows)) return null;

  return mergeIntervals(
    windows.map((item) => ({ startMs: Date.parse(item.start_at), endMs: Date.parse(item.end_at) })),
  );
}

// Free and held time for one day. Uses the backend's windows when it sends
// them; otherwise works them out from the bookable start times.
function buildReadyState(
  times: string[],
  pending: string[],
  duration: number,
  freeWindows?: { start_at: string; end_at: string }[],
  pendingWindows?: { start_at: string; end_at: string }[],
): DayState {
  const minMs = Math.max(1, duration) * 60_000;
  const free = (windowsToIntervals(freeWindows) ?? intervalsFromStarts(times, duration)).filter(
    (item) => item.endMs - item.startMs >= minMs,
  );

  return {
    status: "ready",
    times: [...times].sort(byTime),
    pending: [...pending].sort(byTime),
    free,
    held: windowsToIntervals(pendingWindows) ?? intervalsFromStarts(pending, duration),
    duration,
  };
}

// How many single-date requests run at once in the fallback path.
const CONCURRENCY = 6;

/**
 * Loads open appointment times for every upcoming date in the month being
 * viewed, and caches them so flipping back and forth is instant.
 *
 * It asks the range endpoint for the whole month in ONE request. If that
 * endpoint isn't deployed yet (404/405) it falls back to one request per date
 * using the older single-date endpoint, so the page keeps working either way.
 * Once the range endpoint is live everywhere, the fallback can be deleted.
 */
export function useServiceAvailability(
  serviceId: number | null,
  viewMonth: string,
  today: string,
) {
  const [days, setDays] = useState<Record<string, DayState>>({});
  const [nonce, setNonce] = useState(0);
  const requested = useRef(new Set<string>());
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A different service starts from a clean cache.
  const requestedFor = useRef(serviceId);
  const [daysFor, setDaysFor] = useState(serviceId);

  if (daysFor !== serviceId) {
    setDaysFor(serviceId);
    setDays({});
  }

  useEffect(() => {
    if (serviceId === null || Number.isNaN(serviceId)) return;

    if (requestedFor.current !== serviceId) {
      requestedFor.current = serviceId;
      requested.current = new Set();
    }

    const id = serviceId;
    const keys = datesInMonth(viewMonth).filter(
      (key) => key >= today && !requested.current.has(key),
    );
    if (keys.length === 0) return;

    keys.forEach((key) => requested.current.add(key));
    setDays((prev) => {
      const next = { ...prev };
      keys.forEach((key) => {
        next[key] = { status: "loading" };
      });
      return next;
    });

    function apply(updates: Record<string, DayState>) {
      if (!mounted.current) return;
      setDays((prev) => ({ ...prev, ...updates }));
    }

    // One request for the whole month. Returns false if it should fall back.
    async function loadRange(): Promise<boolean> {
      try {
        const response = await fetchAvailabilityRange(id, keys[0], keys[keys.length - 1]);
        const byDate = new Map(response.days.map((day) => [day.date, day]));
        const updates: Record<string, DayState> = {};

        keys.forEach((key) => {
          const day = byDate.get(key);

          updates[key] = buildReadyState(
            day?.times ?? [],
            day?.pending_times ?? [],
            response.duration,
            day?.free_windows,
            day?.pending_windows,
          );
        });

        apply(updates);
        return true;
      } catch (error) {
        if (isMissingEndpoint(error)) return false;

        const updates: Record<string, DayState> = {};
        keys.forEach((key) => {
          updates[key] = { status: "error" };
        });
        apply(updates);
        return true;
      }
    }

    // Fallback: one request per date.
    async function loadPerDate() {
      const queue = [...keys];

      async function worker() {
        while (queue.length > 0) {
          const key = queue.shift() as string;
          let state: DayState;

          try {
            // `pending_times` is optional on this older endpoint.
            const response = (await fetchServiceAvailableTimes(
              id,
              key,
            )) as Awaited<ReturnType<typeof fetchServiceAvailableTimes>> & {
              pending_times?: string[];
            };
            state = buildReadyState(
              response.times,
              response.pending_times ?? [],
              response.duration,
            );
          } catch {
            state = { status: "error" };
          }

          if (!mounted.current) return;
          apply({ [key]: state });
        }
      }

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, keys.length) }, worker));
    }

    void (async () => {
      const handled = await loadRange();
      if (!handled) await loadPerDate();
    })();
  }, [serviceId, viewMonth, today, nonce]);

  /** Forget these dates so they are fetched again (e.g. after booking). */
  const refresh = useCallback((keys: string[]) => {
    keys.forEach((key) => requested.current.delete(key));
    setDays((prev) => {
      const next = { ...prev };
      keys.forEach((key) => {
        delete next[key];
      });
      return next;
    });
    setNonce((n) => n + 1);
  }, []);

  return { days, refresh };
}