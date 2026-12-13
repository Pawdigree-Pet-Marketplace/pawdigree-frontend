import API_BASE_URL from "./api";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";

export type WalletBalance = { business: string | null; currency: string; pending: string; available: string; total_earned: string; gross_sales: string; commission_paid: string; withdrawn: string; reserved: string };
export type WalletEntry = { id: number; business: string; business_name: string; entry_type: "EARNING" | "REFUND_DEDUCTION" | "WITHDRAWAL" | "ADJUSTMENT"; status: "PENDING" | "AVAILABLE" | "VOIDED"; gross_amount: string; commission_amount: string; net_amount: string; description: string; created_at: string; withdrawal: number | null };
export type PayoutMethod = { id: number; kind: "MOBILE_MONEY" | "BANK"; provider: string; account_name: string; masked_account: string; is_default: boolean };
export type Withdrawal = { id: number; business: string; business_name: string; amount: string; currency: string; status: "REQUESTED" | "APPROVED" | "REJECTED" | "PAID"; payout_kind: string; payout_provider: string; payout_account_name: string; masked_account: string; rejection_reason: string; transfer_reference: string; paid_at: string | null; created_at: string };
export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

async function walletRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await vendorAuthenticatedFetch(new URL(`/api/vendor/wallet/${path}`, API_BASE_URL || window.location.origin), {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    const errors = body && typeof body === "object" ? Object.entries(body as Record<string, unknown>).map(([key, value]) => `${key === "non_field_errors" ? "" : `${key}: `}${Array.isArray(value) ? value.join(" ") : String(value)}`).join("\n") : "";
    throw new Error(errors || `Wallet request failed (${response.status}).`);
  }
  return body as T;
}

function queryString(values: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== "") query.set(key, String(value)); });
  return query.size ? `?${query}` : "";
}

export const fetchWallet = (business?: string) => walletRequest<WalletBalance>(`${queryString({ business })}`);
export const fetchWalletEntries = (filters: { business?: string; entry_type?: string; status?: string; page?: number }) => walletRequest<Page<WalletEntry>>(`transactions/${queryString({ ...filters, page_size: 10 })}`);
export const fetchPayoutMethods = () => walletRequest<PayoutMethod[]>("payout-methods/");
export const savePayoutMethod = (data: Partial<PayoutMethod> & { account_number?: string }) => walletRequest<PayoutMethod>(data.id ? `payout-methods/${data.id}/` : "payout-methods/", { method: data.id ? "PATCH" : "POST", body: JSON.stringify(data) });
export const deletePayoutMethod = (id: number) => walletRequest<void>(`payout-methods/${id}/`, { method: "DELETE" });
export const fetchWithdrawals = (business?: string, page = 1) => walletRequest<Page<Withdrawal>>(`withdrawals/${queryString({ business, page, page_size: 10 })}`);
export const fetchWithdrawal = (id: number) => walletRequest<Withdrawal>(`withdrawals/${id}/`);
export const requestWithdrawal = (data: { business: string; amount: string; payout_method?: number }) => walletRequest<Withdrawal>("withdrawals/", { method: "POST", body: JSON.stringify(data) });
