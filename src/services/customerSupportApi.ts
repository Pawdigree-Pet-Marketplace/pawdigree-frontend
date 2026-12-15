import API_BASE_URL from "./api";
import { customerAuthenticatedFetch } from "./customerAuthenticatedFetch";

export type CustomerSupportCategory =
  | "ACCOUNT_PROFILE"
  | "PET_ADOPTION"
  | "PET_SALES"
  | "MERCHANDISE_ORDERS"
  | "PAYMENTS_REFUNDS"
  | "SERVICE_BOOKINGS"
  | "GENERAL_ENQUIRIES"
  | "TECHNICAL_ISSUES"
  | "OTHER";

export const CUSTOMER_SUPPORT_CATEGORIES: {
  value: CustomerSupportCategory;
  label: string;
}[] = [
  { value: "ACCOUNT_PROFILE", label: "Account & Profile" },
  { value: "PET_ADOPTION", label: "Pet Adoption" },
  { value: "PET_SALES", label: "Pet Sales" },
  { value: "MERCHANDISE_ORDERS", label: "Merchandise Orders" },
  { value: "PAYMENTS_REFUNDS", label: "Payments & Refunds" },
  { value: "SERVICE_BOOKINGS", label: "Service Bookings" },
  { value: "GENERAL_ENQUIRIES", label: "General Enquiries" },
  { value: "TECHNICAL_ISSUES", label: "Technical Issues" },
  { value: "OTHER", label: "Other" },
];

export function customerSupportCategoryLabel(
  category: string,
): string {
  return (
    CUSTOMER_SUPPORT_CATEGORIES.find((item) => item.value === category)
      ?.label ?? category
  );
}

export type CustomerSupportStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "RESOLVED"
  | "CLOSED";

export const CUSTOMER_SUPPORT_STATUS_LABELS: Record<
  CustomerSupportStatus,
  string
> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export type CustomerSupportRequest = {
  request_id: string;
  ticket_reference: string;
  requester_type: "CUSTOMER";
  category: CustomerSupportCategory;
  subject: string;
  description: string;
  status: CustomerSupportStatus;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
};

export type CustomerSupportMessage = {
  message_id: string;
  sender_type: "CUSTOMER" | "SUPPORT";
  body: string;
  created_at: string;
};

export type CustomerSupportPage<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = /^https?:\/\//i.test(path)
    ? path
    : `${(API_BASE_URL ?? "").replace(/\/$/, "")}/api${path}`;
  const response = await customerAuthenticatedFetch(url, init);
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const details =
      data && typeof data === "object"
        ? Object.entries(data as Record<string, unknown>)
            .map(([field, messages]) =>
              `${field}: ${Array.isArray(messages) ? messages.join(" ") : String(messages)}`,
            )
            .join("\n")
        : "";
    throw new Error(details || `Support request failed (${response.status}).`);
  }
  return data as T;
}

async function allPages<T>(firstPath: string): Promise<CustomerSupportPage<T>> {
  const first = await request<CustomerSupportPage<T>>(firstPath);
  const results = [...(first.results ?? [])];
  let next = first.next;
  while (next) {
    const page = await request<CustomerSupportPage<T>>(next);
    results.push(...(page.results ?? []));
    next = page.next;
  }
  return { ...first, count: results.length, next: null, results };
}

export async function listCustomerSupportRequests(
  pageUrl?: string | null,
): Promise<CustomerSupportPage<CustomerSupportRequest>> {
  return request<CustomerSupportPage<CustomerSupportRequest>>(
    pageUrl ?? "/support/requests/",
  );
}

export async function getCustomerSupportRequest(
  id: string,
): Promise<CustomerSupportRequest> {
  return request<CustomerSupportRequest>(
    `/support/requests/${encodeURIComponent(id)}/`,
  );
}

export async function createCustomerSupportRequest(
  input: Pick<CustomerSupportRequest, "category" | "subject" | "description">,
): Promise<CustomerSupportRequest> {
  return request<CustomerSupportRequest>("/support/requests/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function listCustomerSupportMessages(
  id: string,
): Promise<CustomerSupportPage<CustomerSupportMessage>> {
  return allPages<CustomerSupportMessage>(
    `/support/requests/${encodeURIComponent(id)}/messages/`,
  );
}

export async function sendCustomerSupportMessage(
  id: string,
  body: string,
): Promise<CustomerSupportMessage> {
  return request<CustomerSupportMessage>(
    `/support/requests/${encodeURIComponent(id)}/messages/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    },
  );
}
