import API_BASE_URL from "./api";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";

export type VendorSupportCategory =
  | "ACCOUNT_VERIFICATION"
  | "PET_LISTINGS"
  | "MERCHANDISE_ORDERS"
  | "PAYMENTS_EARNINGS"
  | "SERVICES_AVAILABILITY"
  | "GENERAL_ENQUIRIES"
  | "TECHNICAL_ISSUES"
  | "OTHER";

export type SupportStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
export type VendorSupportRequest = {
  request_id: string;
  ticket_reference: string;
  requester_type: "VENDOR";
  category: VendorSupportCategory;
  subject: string;
  description: string;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
};
export type VendorSupportMessage = {
  message_id: string;
  sender_type: "VENDOR" | "SUPPORT";
  body: string;
  created_at: string;
};
type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}/api${path}`;
  const response = await vendorAuthenticatedFetch(url, init);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const details = data && typeof data === "object" ? Object.entries(data as Record<string, unknown>)
      .map(([field, messages]) => `${field}: ${Array.isArray(messages) ? messages.join(" ") : String(messages)}`).join("\n") : "";
    throw new Error(details || `Support request failed (${response.status}).`);
  }
  return data as T;
}

async function allPages<T>(firstPath: string): Promise<Page<T>> {
  const first = await request<Page<T>>(firstPath);
  const results = [...first.results];
  let next = first.next;
  while (next) {
    const page = await request<Page<T>>(next);
    results.push(...page.results);
    next = page.next;
  }
  return { ...first, count: results.length, next: null, results };
}
export async function listVendorSupportRequests(): Promise<Page<VendorSupportRequest>> {
  return allPages<VendorSupportRequest>("/support/requests/?page_size=50");
}
export async function getVendorSupportRequest(id: string): Promise<VendorSupportRequest> {
  return request<VendorSupportRequest>(`/support/requests/${encodeURIComponent(id)}/`);
}
export async function createVendorSupportRequest(input: Pick<VendorSupportRequest, "category" | "subject" | "description">): Promise<VendorSupportRequest> {
  return request<VendorSupportRequest>("/support/requests/", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
}
export async function listVendorSupportMessages(id: string): Promise<Page<VendorSupportMessage>> {
  return allPages<VendorSupportMessage>(`/support/requests/${encodeURIComponent(id)}/messages/?page_size=50`);
}
export async function replyToVendorSupportRequest(id: string, body: string): Promise<VendorSupportMessage> {
  return request<VendorSupportMessage>(`/support/requests/${encodeURIComponent(id)}/messages/`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body }),
  });
}
