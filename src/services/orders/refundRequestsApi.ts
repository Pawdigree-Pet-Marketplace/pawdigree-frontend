import API_BASE_URL from "../api";
import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";

export type RefundReason =
  | "DAMAGED"
  | "WRONG_ITEM"
  | "DEFECTIVE"
  | "OTHER";

export type RefundRequestStatus =
  | "REQUESTED"
  | "APPROVED"
  | "REJECTED"
  | "PROCESSED";

export interface RefundRequest {
  id: number;
  vendor_order_id: number;
  order_id: number;
  business_name: string;
  reason: RefundReason | string;
  description: string;
  amount: string | number | null;
  currency: string;
  status: RefundRequestStatus | string;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRefundRequestPayload {
  vendor_order: number;
  reason: RefundReason;
  description: string;
  amount?: number;
}

function getRefundRequestsUrl(): string {
  if (!API_BASE_URL) {
    throw new Error("The backend API URL is not configured.");
  }
  return new URL("/api/orders/refund-requests/", API_BASE_URL).toString();
}

async function getErrorMessage(response: Response): Promise<string> {
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === "object") {
    const errors = data as Record<string, unknown>;
    if (typeof errors.detail === "string") return errors.detail;
    return Object.entries(errors)
      .map(([field, value]) => {
        const message = Array.isArray(value)
          ? value.join(" ")
          : typeof value === "string"
            ? value
            : JSON.stringify(value);
        return `${field}: ${message}`;
      })
      .join("\n");
  }
  return `Unable to process refund request (${response.status}).`;
}

export async function getRefundRequests(): Promise<RefundRequest[]> {
  const response = await customerAuthenticatedFetch(getRefundRequestsUrl());
  if (!response.ok) throw new Error(await getErrorMessage(response));
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error("Invalid refund request response.");
  return data as RefundRequest[];
}

export async function getRefundRequestById(id: number): Promise<RefundRequest> {
  const url = new URL(`${id}/`, getRefundRequestsUrl()).toString();
  const response = await customerAuthenticatedFetch(url);
  if (!response.ok) throw new Error(await getErrorMessage(response));
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("id" in data)) {
    throw new Error("Invalid refund request response.");
  }
  return data as RefundRequest;
}

export async function createRefundRequest(
  payload: CreateRefundRequestPayload,
): Promise<RefundRequest> {
  const response = await customerAuthenticatedFetch(getRefundRequestsUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(await getErrorMessage(response));
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("id" in data)) {
    throw new Error("Invalid refund request response.");
  }
  return data as RefundRequest;
}
