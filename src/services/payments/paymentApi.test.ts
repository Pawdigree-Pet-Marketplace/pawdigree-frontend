import { afterEach, describe, expect, it, vi } from "vitest";

import { customerAuthenticatedFetch } from "../customerAuthenticatedFetch";
import {
  getPaymentMethods,
  getPaymentStatus,
  simulateSandboxPayment,
  startPayment,
  type Payment,
} from "./paymentApi";

vi.mock("../api", () => ({
  default: "https://api.pawdigree.test",
}));

vi.mock("../customerAuthenticatedFetch", () => ({
  customerAuthenticatedFetch: vi.fn(),
}));

const payment: Payment = {
  id: 99,
  order: 42,
  order_status: "PENDING_PAYMENT",
  order_expires_at: null,
  method: "pesapal",
  amount: "145000.00",
  currency: "UGX",
  status: "PENDING",
  gateway_reference: "PAW-42-ref",
  gateway_transaction_id: "track-99",
  confirmation_code: "",
  payment_channel: "",
  payment_url: "https://payments.pawdigree.test/checkout/99",
  paid_at: null,
  created_at: "2026-11-29T08:15:00Z",
};

function response(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response;
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("payment API contract", () => {
  it("loads available methods and currency from the backend", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(
      response({ methods: ["pesapal"], currency: "UGX" }),
    );

    await expect(getPaymentMethods()).resolves.toEqual({
      methods: ["pesapal"],
      currency: "UGX",
    });
    expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
      "https://api.pawdigree.test/api/payments/methods/",
    );
  });

  it("starts payment with the order ID and backend-supported method only", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(response(payment));

    await expect(startPayment(42, "pesapal")).resolves.toEqual(payment);
    expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
      "https://api.pawdigree.test/api/payments/start/",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: 42, method: "pesapal" }),
      },
    );
  });

  it("loads status by the stable order ID", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(response(payment));

    await expect(getPaymentStatus(42)).resolves.toEqual(payment);
    expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
      "https://api.pawdigree.test/api/payments/orders/42/",
    );
  });

  it.each(["success", "failed"] as const)(
    "sends the sandbox reference and %s result to the development endpoint",
    async (result) => {
      vi.mocked(customerAuthenticatedFetch).mockResolvedValue(response(payment));

      await expect(simulateSandboxPayment("ref-99", result)).resolves.toEqual(
        payment,
      );
      expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
        "https://api.pawdigree.test/api/payments/sandbox/simulate/",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: "ref-99", result }),
        },
      );
    },
  );

  it("does not submit sandbox simulation without a reference", async () => {
    await expect(simulateSandboxPayment(" ", "success")).rejects.toThrow(
      "A payment reference is required",
    );
    expect(customerAuthenticatedFetch).not.toHaveBeenCalled();
  });

  it("rejects malformed payment and method responses", async () => {
    vi.mocked(customerAuthenticatedFetch)
      .mockResolvedValueOnce(response({ methods: [42], currency: "UGX" }))
      .mockResolvedValueOnce(response({ id: 99, status: "SUCCESS" }));

    await expect(getPaymentMethods()).rejects.toThrow(
      "The backend returned invalid payment methods.",
    );
    await expect(getPaymentStatus(42)).rejects.toThrow(
      "The backend returned an invalid payment response.",
    );
  });
});
