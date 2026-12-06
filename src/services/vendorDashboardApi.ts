import API_BASE_URL from "./api";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";

export type TransactionPage<T> = {
  count: number;
  results: T[];
  next: string | null;
};

export type VendorTransactionCustomer = { id: number; name: string };

export type VendorSale = {
  id: number;
  order_id: number | string;
  business_id: string;
  business_name: string;
  status: string;
  created_at: string;
  total: string;
  customer: VendorTransactionCustomer;
  refund_status: string;
  refund_amount: string;
  sale_state?: "PAID" | "RESERVED";
};

export type VendorBookingActivity = {
  booking_id: number;
  business_id: string;
  business_name: string;
  service_name: string;
  customer: VendorTransactionCustomer;
  start_at: string;
  end_at: string;
  status: string;
  created_at: string;
};

export type VendorDashboardStats = {
  currency: string;
  total_sales: string;
  orders: number;
  revenue_net: string;
  pending_bookings: number;
  breakdown: {
    merchandise_sales: string;
    pet_sales: string;
    vendor_refunds_confirmed: string;
    vendor_refunds_required: string;
  };
  unallocated_payment_refunds: {
    amounts_by_currency: Record<string, string>;
    count_only: number;
  };
  refund_limitations: Record<string, boolean>;
};

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^-?\d+(\.\d{1,2})?$/.test(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseVendorDashboardStats(value: unknown): VendorDashboardStats {
  if (!value || typeof value !== "object") throw new Error("The server returned unexpected dashboard statistics.");
  const data = value as Record<string, unknown>;
  const breakdown = data.breakdown;
  const refunds = data.unallocated_payment_refunds;
  const limitations = data.refund_limitations;
  const requiredLimitations = [
    "cancelled_vendor_orders_excluded",
    "payment_level_refunds_not_allocated_to_vendor_orders",
    "mixed_vendor_payment_refund_amount_withheld",
    "business_scoped_refund_amount_withheld_when_checkout_has_other_businesses",
    "unallocated_payment_refunds_informational_only",
    "unallocated_payment_refunds_not_subtracted_from_revenue_net",
  ];
  if (typeof data.currency !== "string" || !/^[A-Z]{3}$/.test(data.currency)
    || !isMoney(data.total_sales) || !isCount(data.orders)
    || !isMoney(data.revenue_net) || !isCount(data.pending_bookings)
    || !breakdown || typeof breakdown !== "object"
    || !isMoney((breakdown as Record<string, unknown>).merchandise_sales)
    || !isMoney((breakdown as Record<string, unknown>).pet_sales)
    || !isMoney((breakdown as Record<string, unknown>).vendor_refunds_confirmed)
    || !isMoney((breakdown as Record<string, unknown>).vendor_refunds_required)
    || !refunds || typeof refunds !== "object"
    || !isCount((refunds as Record<string, unknown>).count_only)
    || !limitations || typeof limitations !== "object"
    || requiredLimitations.some((key) => typeof (limitations as Record<string, unknown>)[key] !== "boolean")) {
    throw new Error("The server returned incomplete or malformed dashboard statistics.");
  }
  const refundAmounts = (refunds as Record<string, unknown>).amounts_by_currency;
  if (!refundAmounts || typeof refundAmounts !== "object" || Array.isArray(refundAmounts)
    || Object.entries(refundAmounts).some(([currency, amount]) => !/^[A-Z]{3}$/.test(currency) || !isMoney(amount))) {
    throw new Error("The server returned incomplete or malformed dashboard statistics.");
  }
  return data as unknown as VendorDashboardStats;
}

export async function fetchVendorDashboardStats(businessId?: string): Promise<VendorDashboardStats> {
  const query = new URLSearchParams();
  if (businessId) query.set("business", businessId);
  const suffix = query.size ? `?${query}` : "";
  const response = await vendorAuthenticatedFetch(
    new URL(`/api/vendor/dashboard/stats/${suffix}`, API_BASE_URL || window.location.origin),
  );
  if (!response.ok) throw new Error(`Dashboard statistics request failed (${response.status}).`);
  return parseVendorDashboardStats(await response.json());
}

export function formatDashboardMoney(amount: string, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

async function transactionPage<T>(path: string, status?: string): Promise<TransactionPage<T>> {
  const query = new URLSearchParams({ page_size: "5" });
  if (status) query.set("status", status);
  const response = await vendorAuthenticatedFetch(
    new URL(`/api/vendor/transactions/${path}/?${query}`, API_BASE_URL || window.location.origin),
  );
  if (!response.ok) throw new Error(`Transaction request failed (${response.status}).`);
  const data = await response.json() as Partial<TransactionPage<T>>;
  if (!Array.isArray(data.results)) throw new Error("The server returned an unexpected transaction response.");
  return { count: Number(data.count ?? 0), results: data.results, next: data.next ?? null };
}

export const fetchVendorDashboardOrders = () => transactionPage<VendorSale>("orders");
export const fetchVendorDashboardPetSales = (status?: string) => transactionPage<VendorSale>("pet-sales", status);
export const fetchVendorDashboardBookings = (status?: string) => transactionPage<VendorBookingActivity>("bookings", status);
