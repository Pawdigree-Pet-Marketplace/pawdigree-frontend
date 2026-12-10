import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCart } from "../../context/CartContext";
import {
  getPaymentMethods,
  getPaymentStatus,
  simulateSandboxPayment,
  startPayment,
  PaymentApiError,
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
  PaymentApiError: class extends Error {
    status: number;
    code?: string;
    constructor(message: string, status: number, code?: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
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
    methods: [
      { code: "airtel_money", label: "Airtel Money", available: false },
      { code: "mtn_momo", label: "MTN Mobile Money", available: false },
      { code: "card", label: "Card", available: false },
    ],
    powered_by: "Pesapal",
    currency: "UGX",
  });
  vi.mocked(getPaymentStatus).mockResolvedValue(pendingPayment);
  vi.mocked(simulateSandboxPayment).mockResolvedValue(pendingPayment);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe("SandboxPaymentPage", () => {
  it("shows only supported methods and disables those unavailable from the backend", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: false },
        { code: "mtn_momo", label: "MTN Mobile Money", available: false },
        { code: "card", label: "Card", available: false },
        { code: "pesapal", label: "Pesapal", available: true },
        { code: "other", label: "Other", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    const { container } = renderPayment("/customer/payment?order_id=42");

    expect(await screen.findByRole("button", { name: /Airtel Money/i }))
      .toBeDisabled();
    expect(screen.getByRole("button", { name: /MTN Mobile Money/i }))
      .toBeDisabled();
    expect(screen.getByRole("button", { name: /^Credit Card/ }))
      .toBeDisabled();
    expect(screen.queryByRole("button", { name: /Pesapal/i }))
      .not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Other/ }))
      .not.toBeInTheDocument();
    expect(container.querySelectorAll(".sandbox-payment-method"))
      .toHaveLength(3);
    expect(screen.getAllByText("Currently unavailable")).toHaveLength(3);
    expect(screen.getByText("Powered by Pesapal")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Airtel Money/i }));
    expect(startPayment).not.toHaveBeenCalled();
  });

  it.each([
    ["airtel_money", "Airtel Money", "Airtel Money"],
    ["mtn_momo", "MTN Mobile Money", "MTN Mobile Money"],
    ["card", "Credit Card", "Card"],
  ])("starts %s and follows the backend sandbox flow", async (code, visibleLabel, backendLabel) => {
    const paid = {
      ...pendingPayment,
      method: code,
      status: "PAID" as const,
      order_status: "PAID",
    };
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code, label: backendLabel, available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: code,
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });
    vi.mocked(getPaymentStatus)
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce(paid);
    vi.mocked(simulateSandboxPayment).mockResolvedValue(paid);

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: new RegExp(visibleLabel) }),
    );

    if (code === "card") {
      fireEvent.change(screen.getByLabelText("Name on card"), {
        target: { value: "Test Customer" },
      });
      fireEvent.change(screen.getByLabelText("Card number"), {
        target: { value: "4242424242424242" },
      });
      fireEvent.change(screen.getByLabelText("Expiry date"), {
        target: { value: "12/29" },
      });
      fireEvent.change(screen.getByLabelText("Security code"), {
        target: { value: "123" },
      });
    } else {
      fireEvent.change(screen.getByLabelText("Mobile money number"), {
        target: { value: "0771234567" },
      });
    }

    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(startPayment).toHaveBeenCalledWith(42, code);
    expect(await screen.findByRole("heading", { name: "Payment Status" }))
      .toBeInTheDocument();
    expect(getPaymentStatus).toHaveBeenCalledWith(42);
    expect(
      await screen.findByRole("button", { name: "Confirm Payment" }),
    ).toBeInTheDocument();
    expect(document.querySelector("iframe")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm Payment" }));

    expect(simulateSandboxPayment).toHaveBeenCalledWith(
      pendingPayment.gateway_reference,
      "success",
    );
    expect(await screen.findByText("Verified Receipt")).toBeInTheDocument();
  });

  it("prevents duplicate method requests while payment start is pending", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    let resolvePayment!: (value: Payment) => void;
    vi.mocked(startPayment).mockReturnValue(
      new Promise((resolve) => {
        resolvePayment = resolve;
      }),
    );

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });

    const continueButton = screen.getByRole("button", {
      name: "Continue to pay",
    });
    fireEvent.click(continueButton);
    fireEvent.click(continueButton);

    expect(startPayment).toHaveBeenCalledOnce();
    expect(continueButton).toBeDisabled();
    resolvePayment({
      ...pendingPayment,
      method: "airtel_money",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    expect(
      await screen.findByRole("button", { name: "Confirm Payment" }),
    ).toBeInTheDocument();
  });

  it("shows the backend unavailable detail and keeps the options page", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockRejectedValue(
      new PaymentApiError(
        "Airtel Money is currently unavailable. It will be available soon.",
        503,
        "payment_method_unavailable",
      ),
    );

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/ }),
    );
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "HTTP 503, payment_method_unavailable): Airtel Money is currently unavailable. It will be available soon.",
    );
    expect(screen.getByRole("button", { name: /Airtel Money/ }))
      .toBeEnabled();
    expect(screen.queryByText("Verified Receipt")).not.toBeInTheDocument();
  });

  it("shows unknown method errors without creating a payment result", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockRejectedValue(
      new PaymentApiError("Unknown payment method.", 400, "unknown_method"),
    );

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /^Credit Card/ }));
    fireEvent.change(screen.getByLabelText("Name on card"), {
      target: { value: "Test Customer" },
    });
    fireEvent.change(screen.getByLabelText("Card number"), {
      target: { value: "4242424242424242" },
    });
    fireEvent.change(screen.getByLabelText("Expiry date"), {
      target: { value: "12/29" },
    });
    fireEvent.change(screen.getByLabelText("Security code"), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "HTTP 400, unknown_method): Unknown payment method.",
    );
    expect(screen.queryByText("Verified Receipt")).not.toBeInTheDocument();
  });

  it("starts at no result for pending and does not show a receipt", async () => {
    renderPayment("/payment/result/42");

    expect(await screen.findByRole("heading", { name: "Payment pending" }))
      .toBeInTheDocument();
    expect(
      screen.queryByText("Verified Receipt"),
    ).not.toBeInTheDocument();
  });

  it("shows Confirm Payment and refreshes to PAID", async () => {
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

    const paymentDetails = await screen.findByText("Order reference");
    const confirmButton = await screen.findByRole("button", {
      name: "Confirm Payment",
    });
    expect(paymentDetails.closest(".sandbox-payment-card"))
      .toContainElement(confirmButton);
    expect(confirmButton.closest(".sandbox-payment-actions"))
      .toBeInTheDocument();

    fireEvent.click(
      confirmButton,
    );

    expect(
      screen.queryByRole("button", { name: /Simulate Failed Payment/i }),
    ).not.toBeInTheDocument();
    expect(simulateSandboxPayment).toHaveBeenCalledWith(
      "PAW-42-ref",
      "success",
    );
    expect(await screen.findByText("Verified Receipt")).toBeInTheDocument();
  });

  it("shows a backend-reported payment failure without a receipt", async () => {
    const failed = {
      ...pendingPayment,
      status: "FAILED" as const,
      order_status: "CANCELLED",
    };
    vi.mocked(getPaymentStatus).mockResolvedValue(failed);
    renderPayment("/payment/result/42");

    expect(await screen.findByRole("heading", { name: "Payment failed" }))
      .toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Start Checkout Again" }),
    ).toHaveAttribute("href", "/customer/checkout");
    expect(
      screen.queryByText("Verified Receipt"),
    ).not.toBeInTheDocument();
    expect(simulateSandboxPayment).not.toHaveBeenCalled();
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
    fireEvent.click(success);

    expect(simulateSandboxPayment).toHaveBeenCalledOnce();
    expect(success).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Simulate Failed Payment/i }),
    ).not.toBeInTheDocument();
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
