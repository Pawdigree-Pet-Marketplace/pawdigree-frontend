import { afterEach, describe, expect, it, vi } from "vitest";
import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";
import { rescheduleCustomerBooking } from "./bookingApi";

vi.mock("../customerAuthenticatedFetch", () => ({
  customerAuthenticatedFetch: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

describe("rescheduleCustomerBooking", () => {
  it("posts the unchanged JSON payload with an explicit JSON content type", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ booking_id: 4 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await rescheduleCustomerBooking(4, "2026-12-18T09:00:00Z");

    expect(customerAuthenticatedFetch).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = vi.mocked(customerAuthenticatedFetch).mock.calls[0];
    expect(requestUrl).toBe("/api/bookings/4/reschedule/");
    expect(requestInit?.method).toBe("POST");
    expect(requestInit?.headers).toEqual({ "Content-Type": "application/json" });
    expect(requestInit?.body).toBe(JSON.stringify({ start_at: "2026-12-18T09:00:00Z" }));
    expect(JSON.parse(String(requestInit?.body))).toEqual({ start_at: "2026-12-18T09:00:00Z" });
  });
});
