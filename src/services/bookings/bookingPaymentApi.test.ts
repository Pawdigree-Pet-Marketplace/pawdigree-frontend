import { afterEach, describe, expect, it, vi } from "vitest";

const { customerAuthenticatedFetch } = vi.hoisted(() => ({
  customerAuthenticatedFetch: vi.fn(),
}));
vi.mock("../customerAuthenticatedFetch", () => ({ customerAuthenticatedFetch }));

import {
  bookingPaymentResultPath,
  getBookingPayment,
  startBookingPayment,
} from "./bookingPaymentApi";

afterEach(() => vi.clearAllMocks());

describe("booking payment API", () => {
  it("starts a payment with only the method and returns the payment page link", async () => {
    customerAuthenticatedFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "PENDING", payment_url: "https://pay.test/x" }), { status: 201 }),
    );
    const payment = await startBookingPayment(12, "mtn_momo");
    expect(payment.payment_url).toBe("https://pay.test/x");
    const [url, init] = customerAuthenticatedFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/bookings/12/pay/");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ method: "mtn_momo" });
  });

  it("shows the server's message when a payment cannot start", async () => {
    customerAuthenticatedFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "The payment deadline has passed." }), { status: 400 }),
    );
    await expect(startBookingPayment(12, "card")).rejects.toThrow("The payment deadline has passed.");
  });

  it("reads the latest payment for a booking", async () => {
    customerAuthenticatedFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ status: "PAID", booking_payment_status: "paid" }), { status: 200 }),
    );
    await expect(getBookingPayment(12)).resolves.toMatchObject({ status: "PAID" });
    expect(customerAuthenticatedFetch.mock.calls[0][0]).toBe("/api/bookings/12/payment/");
  });

  it("builds the result page path the payment provider returns to", () => {
    expect(bookingPaymentResultPath(12)).toBe("/customer/booking-payment/result/12");
  });
});
