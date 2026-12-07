// Calls for the multi-slot booking flow:
//   GET  /api/bookings/services/{id}/availability/?from=&to=   (public)
//   GET  /api/services/{id}/weekly-hours/                       (public)
//   POST /api/bookings/bulk/                                    (customers only)

import API_BASE_URL from "../api";
// The same customer-side authenticated fetch that createServiceBooking uses.
import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";
import type { PetBookingFields } from "../../utils/bookingPetDetails";
import { ApiError, SlotsUnavailableError, type SlotConflict } from "./bookingErrors";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface RangeAvailabilityDay {
  date: string;
  // Bookable right now.
  times: string[];
  // Held by a pending booking (including the customer's own).
  pending_times?: string[];
  // Optional extras (not sent by the backend yet): free stretches of time.
  // Without them the page derives free time from `times`.
  free_windows?: { start_at: string; end_at: string }[];
  pending_windows?: { start_at: string; end_at: string }[];
}

export interface RangeAvailabilityResponse {
  service_id: number;
  timezone: string;
  duration: number;
  days: RangeAvailabilityDay[];
}

export interface WeeklyHoursEntry {
  // 0 = Monday ... 6 = Sunday.
  weekday: number;
  windows: { start_time: string; end_time: string }[];
}

export interface WeeklyHoursResponse {
  service_id: number;
  timezone: string;
  duration: number;
  weekly_hours: WeeklyHoursEntry[];
}

export interface BulkBookingInput extends Partial<PetBookingFields> {
  service: number;
  notes: string;
  slots: { start_at: string }[];
}

export interface BulkBookingResponse {
  // A UUID.
  group_id: string;
  service: { id: number; name: string; duration: number };
  slot_count: number;
  unit_price: string;
  total_price: string;
  bookings: {
    booking_id: number;
    start_at: string;
    end_at: string;
    status: string;
    price: string;
  }[];
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function collectMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectMessages);
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap(collectMessages);
  }
  return [];
}

async function readBody(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

function messageFrom(status: number, body: unknown): string {
  if (status === 401) return "Your session has expired. Please log in again.";

  const text = collectMessages(body).join(" ").trim();
  return text || `Request failed (${status}). Please try again.`;
}

async function getPublic<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Accept: "application/json" },
  });
  const body = await readBody(response);

  if (!response.ok) {
    throw new ApiError(response.status, messageFrom(response.status, body), body);
  }

  return body as T;
}

/* ------------------------------------------------------------------ */
/* Calls                                                               */
/* ------------------------------------------------------------------ */

/** Open and pending times for every date from `from` to `to` (max 62 days). */
export function fetchAvailabilityRange(
  serviceId: number,
  from: string,
  to: string,
): Promise<RangeAvailabilityResponse> {
  const params = new URLSearchParams({ from, to });

  return getPublic<RangeAvailabilityResponse>(
    `/api/bookings/services/${serviceId}/availability/?${params.toString()}`,
  );
}

/** The weekly opening hours the vendor configured. */
export function fetchWeeklyHours(serviceId: number): Promise<WeeklyHoursResponse> {
  return getPublic<WeeklyHoursResponse>(`/api/services/${serviceId}/weekly-hours/`);
}

/**
 * Book every slot in one all-or-nothing request.
 * Throws SlotsUnavailableError on 409 (nothing was booked) and ApiError otherwise.
 */
export async function createBulkBooking(
  input: BulkBookingInput,
): Promise<BulkBookingResponse> {
  const response = await customerAuthenticatedFetch("/api/bookings/bulk/", {
    method: "POST",
    headers:{ "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await readBody(response);

  if (response.status === 409) {
    const data = (body ?? {}) as { detail?: string; slots?: SlotConflict[] };

    throw new SlotsUnavailableError(
      data.detail || "Some of the selected times are no longer available.",
      Array.isArray(data.slots) ? data.slots : [],
    );
  }

  if (!response.ok) {
    throw new ApiError(response.status, messageFrom(response.status, body), body);
  }

  return body as BulkBookingResponse;
}