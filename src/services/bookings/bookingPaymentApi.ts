import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";

export type BookingPaymentMethod = "airtel_money" | "mtn_momo" | "card";

export type BookingPaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUND_REQUIRED";

export interface BookingPayment {
  status: BookingPaymentStatus;
  // "unpaid" or "paid", the payment state of the booking itself.
  booking_payment_status?: string | null;
  failure_reason?: string | null;
  amount?: string | null;
  currency?: string | null;
  payment_url?: string | null;
  gateway_reference?: string | null;
}

/** The place the payment gateway sends the customer back to. */
export function bookingPaymentResultPath(bookingId: number | string): string {
  return `/customer/booking-payment/result/${bookingId}`;
}

async function readError(response: Response, fallback: string): Promise<string> {
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === "object") {
    const fields = data as Record<string, unknown>;
    if (typeof fields.detail === "string") return fields.detail;
    const text = Object.values(fields)
      .map((value) => (Array.isArray(value) ? value.join(" ") : String(value)))
      .join(" ")
      .trim();
    if (text) return text;
  }
  return fallback;
}

/**
 * Starts (or resumes) the online payment for an accepted booking. The amount
 * always comes from the booking. Calling it twice returns the same pending
 * payment, so it is safe to call again after a failure.
 */
export async function startBookingPayment(
  bookingId: number,
  method: BookingPaymentMethod,
): Promise<BookingPayment> {
  const response = await customerAuthenticatedFetch(
    `/api/bookings/${bookingId}/pay/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ method }),
    },
  );
  if (!response.ok) {
    throw new Error(
      await readError(response, "We couldn't start the payment. Please try again."),
    );
  }
  return (await response.json()) as BookingPayment;
}

/** The latest payment for a booking. The page only reads it, never confirms it. */
export async function getBookingPayment(
  bookingId: number,
): Promise<BookingPayment> {
  const response = await customerAuthenticatedFetch(
    `/api/bookings/${bookingId}/payment/`,
    { method: "GET" },
  );
  if (!response.ok) {
    throw new Error(
      await readError(response, "We couldn't check this payment. Please try again."),
    );
  }
  return (await response.json()) as BookingPayment;
}
