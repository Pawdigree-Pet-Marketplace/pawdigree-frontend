import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchVendorDashboardStats } from "./vendorDashboardApi";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";

vi.mock("./vendorAuthenticatedFetch", () => ({ vendorAuthenticatedFetch: vi.fn() }));

const responseBody = {
  currency: "UGX",
  total_sales: "0.00",
  orders: 0,
  revenue_net: "0.00",
  pending_bookings: 0,
  breakdown: {
    merchandise_sales: "0.00",
    pet_sales: "0.00",
    vendor_refunds_confirmed: "0.00",
    vendor_refunds_required: "0.00",
  },
  unallocated_payment_refunds: { amounts_by_currency: {}, count_only: 0 },
  refund_limitations: {
    cancelled_vendor_orders_excluded: true,
    payment_level_refunds_not_allocated_to_vendor_orders: true,
    mixed_vendor_payment_refund_amount_withheld: true,
    business_scoped_refund_amount_withheld_when_checkout_has_other_businesses: true,
    unallocated_payment_refunds_informational_only: true,
    unallocated_payment_refunds_not_subtracted_from_revenue_net: true,
  },
};

describe("fetchVendorDashboardStats", () => {
  afterEach(() => vi.clearAllMocks());

  it("requests aggregate statistics without a business parameter", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue({ ok: true, json: async () => responseBody } as Response);
    const result = await fetchVendorDashboardStats();
    expect(vendorAuthenticatedFetch).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/api/vendor/dashboard/stats/", search: "" }));
    expect(result.total_sales).toBe("0.00");
  });

  it("passes the selected business UUID and preserves returned statistics", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue({ ok: true, json: async () => responseBody } as Response);
    await fetchVendorDashboardStats("0a1743ac-71e5-4125-a0e6-fbe42a4cb45c");
    expect(vendorAuthenticatedFetch).toHaveBeenCalledWith(expect.objectContaining({
      pathname: "/api/vendor/dashboard/stats/",
      search: "?business=0a1743ac-71e5-4125-a0e6-fbe42a4cb45c",
    }));
  });

  it.each([
    ["total_sales", undefined],
    ["orders", "many"],
    ["currency", ""],
    ["revenue_net", "NaN"],
    ["pending_bookings", -1],
  ])("rejects missing or malformed %s instead of treating it as zero", async (field, badValue) => {
    const malformed = { ...responseBody, [field]: badValue };
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue({ ok: true, json: async () => malformed } as Response);
    await expect(fetchVendorDashboardStats()).rejects.toThrow(/malformed dashboard statistics/i);
  });

  it("rejects an API failure", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue({ ok: false, status: 503 } as Response);
    await expect(fetchVendorDashboardStats()).rejects.toThrow("Dashboard statistics request failed (503).");
  });
});
