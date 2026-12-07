import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCart } from "../../context/CartContext";
import {
  getPaymentMethods,
  getPaymentStatus,
  simulateSandboxPayment,
  type Payment,
} from "../../services/payments/paymentApi";
import SandboxPaymentPage from "./SandboxPaymentPage";

vi.mock("../../context/CartContext", () => ({
  useCart: vi.fn(),
}));

vi.mock("../../services/payments/paymentApi", () => ({
  getPaymentMethods: vi.fn(),
  getPaymentStatus: vi.fn(),
  simulateSandboxPayment: vi.fn(),
  startPayment: vi.fn(),
}));

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({ default: () => <nav aria-label="Customer navigation" /> }),
);

const pendingPayment: Payment = {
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
  payment_url: "",
  paid_at: null,
  created_at: "2026-11-29T08:15:00Z",
};

const refreshCart = vi.fn<() => Promise<void>>();

function renderPayment(path = "/sandbox-pay?reference=PAW-42-ref&order_id=42") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/customer/payment" element={<SandboxPaymentPage />} />
        <Route path="/sandbox-pay" element={<SandboxPaymentPage />} />
        <Route
          path="/payment/result/:orderId"
          element={<SandboxPaymentPage />}
        />
        <Route
          path="/customer/order-confirmation/:orderId"
          element={<div>Order Confirmation</div>}
        />
        <Route
          path="/customer/receipt/:orderId"
          element={<div>Verified Receipt</div>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  refreshCart.mockResolvedValue(undefined);
  vi.mocked(useCart).mockReturnValue({
    cartItems: [],
    addToCart: vi.fn(),
    addPetToCart: vi.fn(),
    updateQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    clearCart: vi.fn(),
    refreshCart,
    cartCount: 0,
    cartTotal: "0.00",
    hasUnavailableItems: false,
    loading: false,
    error: null,
    clearError: vi.fn(),
  });
  vi.mocked(getPaymentMethods).mockResolvedValue({
    methods: ["pesapal"],
    currency: "UGX",
  });
  vi.mocked(getPaymentStatus).mockResolvedValue(pendingPayment);
  vi.mocked(simulateSandboxPayment).mockResolvedValue(pendingPayment);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("SandboxPaymentPage", () => {
  it("shows Pesapal and explains that channels are selected on Pesapal", async () => {
    renderPayment("/customer/payment?order_id=42");

    expect(await screen.findByText("Pesapal")).toBeInTheDocument();
    expect(
      screen.getByText(/choose an available channel/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("radio"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Continue to Order Confirmation",
      }),
    ).toBeEnabled();
  });

  it("starts at no result for pending and does not show a receipt", async () => {
    renderPayment("/payment/result/42");

    expect(await screen.findByRole("heading", { name: "Payment pending" }))
      .toBeInTheDocument();
    expect(
      screen.queryByText("Verified Receipt"),
    ).not.toBeInTheDocument();
  });

  it("shows the sandbox controls and refreshes to PAID", async () => {
    const paid = {
      ...pendingPayment,
      status: "PAID" as const,
      order_status: "PAID",
      paid_at: "2026-11-29T08:30:00Z",
    };
    vi.mocked(simulateSandboxPayment).mockResolvedValue(paid);
    vi.mocked(getPaymentStatus)
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce(paid);
    renderPayment("/sandbox-pay?reference=stale-query-ref&order_id=42");

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Confirm Payment",
      }),
    );

    expect(simulateSandboxPayment).toHaveBeenCalledWith(
      "PAW-42-ref",
      "success",
    );
    expect(await screen.findByText("Verified Receipt")).toBeInTheDocument();
  });

  it("shows failed simulation as failed and does not show a receipt", async () => {
    const failed = {
      ...pendingPayment,
      status: "FAILED" as const,
      order_status: "CANCELLED",
    };
    vi.mocked(simulateSandboxPayment).mockResolvedValue(failed);
    vi.mocked(getPaymentStatus)
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce(failed);
    renderPayment();

    fireEvent.click(
      await screen.findByRole("button", { name: "Simulate Failed Payment" }),
    );

    expect(simulateSandboxPayment).toHaveBeenCalledWith(
      "PAW-42-ref",
      "failed",
    );
    expect(await screen.findByRole("heading", { name: "Payment failed" }))
      .toBeInTheDocument();
    expect(
      screen.queryByText("Verified Receipt"),
    ).not.toBeInTheDocument();
  });

  it("prevents duplicate simulation submissions", async () => {
    let resolveSimulation!: (value: Payment) => void;
    vi.mocked(simulateSandboxPayment).mockReturnValue(
      new Promise((resolve) => {
        resolveSimulation = resolve;
      }),
    );
    renderPayment();

    const success = await screen.findByRole("button", {
      name: "Confirm Payment",
    });
    const failed = screen.getByRole("button", {
      name: "Simulate Failed Payment",
    });
    fireEvent.click(success);

    expect(simulateSandboxPayment).toHaveBeenCalledOnce();
    expect(success).toBeDisabled();
    expect(failed).toBeDisabled();
    resolveSimulation(pendingPayment);
  });

  it("does not expose sandbox controls in production", async () => {
    vi.stubEnv("DEV", false);
    renderPayment();

    expect(await screen.findByRole("heading", { name: "Payment pending" }))
      .toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Simulate/ }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["REFUND_REQUIRED", "Payment requires support"],
    ["REFUNDED", "Payment refunded"],
  ] as const)(
    "handles backend payment status %s",
    async (status, heading) => {
      vi.mocked(getPaymentStatus).mockResolvedValue({
        ...pendingPayment,
        status,
      });
      renderPayment("/payment/result/42");

      expect(await screen.findByRole("heading", { name: heading }))
        .toBeInTheDocument();
      expect(
        screen.queryByText("Verified Receipt"),
      ).not.toBeInTheDocument();
    },
  );

  it("does not invent a receipt when payment status is mismatched", async () => {
    vi.mocked(getPaymentStatus).mockResolvedValue({
      ...pendingPayment,
      order: 41,
      status: "PAID",
    });
    renderPayment("/payment/result/42");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "does not match this order",
    );
  });
});
