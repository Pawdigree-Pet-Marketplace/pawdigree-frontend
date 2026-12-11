import API_BASE_URL from "../api";
import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "REFUND_REQUIRED"
  | "REFUNDED";

export interface PaymentMethodsResponse {
  methods: PaymentMethod[];
  powered_by: string;
  currency: string;
}

export interface PaymentMethod {
  code: string;
  label: string;
  available: boolean;
}

export interface SavedPaymentPreference {
  id: number;
  provider: "airtel_money" | "mtn_momo";
  phone_number: string;
  created_at: string;
  updated_at: string;
}

export class PaymentApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "PaymentApiError";
    this.status = status;
    this.code = code;
  }
}

export interface Payment {
  id: number;
  order: number;
  order_status: string;
  order_expires_at: string | null;
  method: string;
  amount: string;
  currency: string;
  status: PaymentStatus;
  gateway_reference: string;
  gateway_transaction_id: string;
  confirmation_code: string;
  payment_channel: string;
  payment_url: string;
  paid_at: string | null;
  created_at: string;
}

export type SandboxPaymentResult = "success" | "failed";

const paymentStatuses: PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_REQUIRED",
  "REFUNDED",
];

function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === "string" &&
    paymentStatuses.some((status) => status === value);
}

function getPaymentsUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    throw new Error("The backend API URL is not configured.");
  }

  return new URL(`/api/payments${endpoint}`, API_BASE_URL).toString();
}

async function getStructuredPaymentError(
  response: Response,
): Promise<PaymentApiError> {
  const data: unknown = await response.json().catch(() => null);

  if (data && typeof data === "object") {
    const errors = data as Record<string, unknown>;
    const detail = typeof errors.detail === "string"
      ? errors.detail
      : Object.entries(errors)
        .map(([field, value]) => {
          const message = Array.isArray(value)
            ? value.join(" ")
            : typeof value === "string"
              ? value
              : JSON.stringify(value);
          return `${field}: ${message}`;
        })
        .join("\n") || `Payment request failed (${response.status}).`;
    const code =
      typeof errors.code === "string" ? errors.code : undefined;
    return new PaymentApiError(detail, response.status, code);
  }

  return new PaymentApiError(
    `Payment request failed (${response.status}).`,
    response.status,
  );
}

async function handlePaymentResponse(
  response: Response,
): Promise<Payment> {
  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    !("id" in data) ||
    typeof data.id !== "number" ||
    !("order" in data) ||
    typeof data.order !== "number" ||
    !("order_status" in data) ||
    typeof data.order_status !== "string" ||
    !("order_expires_at" in data) ||
    !(typeof data.order_expires_at === "string" || data.order_expires_at === null) ||
    !("method" in data) ||
    typeof data.method !== "string" ||
    !("amount" in data) ||
    typeof data.amount !== "string" ||
    !("currency" in data) ||
    typeof data.currency !== "string" ||
    !("status" in data) ||
    !isPaymentStatus(data.status) ||
    !("gateway_reference" in data) ||
    typeof data.gateway_reference !== "string" ||
    !("gateway_transaction_id" in data) ||
    typeof data.gateway_transaction_id !== "string" ||
    !("confirmation_code" in data) ||
    typeof data.confirmation_code !== "string" ||
    !("payment_channel" in data) ||
    typeof data.payment_channel !== "string" ||
    !("payment_url" in data) ||
    typeof data.payment_url !== "string" ||
    !("paid_at" in data) ||
    !(typeof data.paid_at === "string" || data.paid_at === null) ||
    !("created_at" in data) ||
    typeof data.created_at !== "string"
  ) {
    throw new Error("The backend returned an invalid payment response.");
  }

  return {
    id: data.id,
    order: data.order,
    order_status: data.order_status,
    order_expires_at: data.order_expires_at,
    method: data.method,
    amount: data.amount,
    currency: data.currency,
    status: data.status,
    gateway_reference: data.gateway_reference,
    gateway_transaction_id: data.gateway_transaction_id,
    confirmation_code: data.confirmation_code,
    payment_channel: data.payment_channel,
    payment_url: data.payment_url,
    paid_at: data.paid_at,
    created_at: data.created_at,
  };
}

// GET /api/payments/methods/
export async function getPaymentMethods(): Promise<PaymentMethodsResponse> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl("/methods/"),
  );

  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    !("methods" in data) ||
    !Array.isArray(data.methods) ||
    !("powered_by" in data) ||
    typeof data.powered_by !== "string" ||
    !("currency" in data) ||
    !data.methods.every(
      (method): method is PaymentMethod =>
        Boolean(
          method &&
          typeof method === "object" &&
          "code" in method &&
          typeof method.code === "string" &&
          "label" in method &&
          typeof method.label === "string" &&
          "available" in method &&
          typeof method.available === "boolean",
        ),
    ) ||
    typeof data.currency !== "string"
  ) {
    throw new Error("The backend returned invalid payment methods.");
  }

  return data as PaymentMethodsResponse;
}

// POST /api/payments/start/
export async function startPayment(
  orderId: number,
  method: string,
): Promise<Payment> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl("/start/"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        order_id: orderId,
        method,
      }),
    },
  );

  return handlePaymentResponse(response);
}

// GET /api/payments/orders/{order_id}/
export async function getPaymentStatus(
  orderId: number,
): Promise<Payment> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl(`/orders/${orderId}/`),
  );

  return handlePaymentResponse(response);
}

// POST /api/payments/sandbox/simulate/ (development sandbox only)
export async function simulateSandboxPayment(
  reference: string,
  result: SandboxPaymentResult,
): Promise<Payment> {
  if (!reference.trim()) {
    throw new Error("A payment reference is required for sandbox simulation.");
  }

  const response = await customerAuthenticatedFetch(
    getPaymentsUrl("/sandbox/simulate/"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ reference, result }),
    },
  );

  return handlePaymentResponse(response);
}

// GET /api/payments/saved/
export async function getSavedPaymentPreferences(): Promise<SavedPaymentPreference[]> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl("/saved/"),
  );

  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }

  const data: unknown = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("The backend returned an invalid saved payment preferences response.");
  }

  return data as SavedPaymentPreference[];
}

// POST /api/payments/saved/
export async function savePaymentPreference(
  provider: string,
  phoneNumber: string,
): Promise<SavedPaymentPreference> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl("/saved/"),
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider,
        phone_number: phoneNumber,
      }),
    },
  );

  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }

  const data: unknown = await response.json();
  return data as SavedPaymentPreference;
}

// PATCH /api/payments/saved/<id>/
export async function updateSavedPaymentPreference(
  id: number,
  provider: string,
  phoneNumber: string,
): Promise<SavedPaymentPreference> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl(`/saved/${id}/`),
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider,
        phone_number: phoneNumber,
      }),
    },
  );

  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }

  const data: unknown = await response.json();
  return data as SavedPaymentPreference;
}

// DELETE /api/payments/saved/<id>/
export async function deleteSavedPaymentPreference(id: number): Promise<void> {
  const response = await customerAuthenticatedFetch(
    getPaymentsUrl(`/saved/${id}/`),
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    const error = await getStructuredPaymentError(response);
    throw error;
  }
}
