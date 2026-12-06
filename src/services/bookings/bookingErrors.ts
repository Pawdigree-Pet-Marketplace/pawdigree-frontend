// Error types shared by the booking API calls and the booking page.

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export type SlotConflictReason =
  | "already_booked"
  | "outside_availability"
  | "in_the_past"
  | "overlaps_your_booking"
  | "invalid_start_time"
  | "overlaps_another_slot"
  | "service_unavailable";

export interface SlotConflict {
  start_at: string;
  reason: SlotConflictReason | string;
}

/** The bulk booking answered 409: nothing was booked. */
export class SlotsUnavailableError extends Error {
  slots: SlotConflict[];

  constructor(message: string, slots: SlotConflict[]) {
    super(message);
    this.name = "SlotsUnavailableError";
    this.slots = slots;
  }
}

const REASON_TEXT: Record<string, string> = {
  already_booked: "was just taken",
  outside_availability: "is outside the opening hours",
  in_the_past: "has already passed",
  overlaps_your_booking: "overlaps another booking of yours",
  invalid_start_time: "is not a valid start time",
  overlaps_another_slot: "overlaps another time you chose",
  service_unavailable: "is no longer available",
};

export function describeConflictReason(reason: string): string {
  return REASON_TEXT[reason] ?? "can't be booked";
}

/** True when the endpoint isn't deployed (yet) rather than rejecting the request. */
export function isMissingEndpoint(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 405);
}