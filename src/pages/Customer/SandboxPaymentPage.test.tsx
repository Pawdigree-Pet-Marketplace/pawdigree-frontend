import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCart } from "../../context/CartContext";
import {
  getPaymentMethods,
  getPaymentStatus,
  getSavedPaymentPreferences,
  savePaymentPreference,
  updateSavedPaymentPreference,
  deleteSavedPaymentPreference,
  simulateSandboxPayment,
  startPayment,
  PaymentApiError,
  type Payment,
} from "../../services/payments/paymentApi";
import SandboxPaymentPage from "./SandboxPaymentPage";
import PaymentDetailsPage from "./PaymentDetailsPage";

vi.mock("../../context/CartContext", () => ({
  useCart: vi.fn(),
}));

vi.mock("../../services/payments/paymentApi", () => ({
  getPaymentMethods: vi.fn(),
  getPaymentStatus: vi.fn(),
  getSavedPaymentPreferences: vi.fn(),
  savePaymentPreference: vi.fn(),
  updateSavedPaymentPreference: vi.fn(),
  deleteSavedPaymentPreference: vi.fn(),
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
        <Route
          path="/customer/payment/details/:orderId"
          element={<PaymentDetailsPage />}
        />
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
  vi.mocked(getSavedPaymentPreferences).mockResolvedValue([]);
  vi.mocked(savePaymentPreference).mockResolvedValue({
    id: 1,
    provider: "airtel_money",
    phone_number: "0701234567",
    created_at: "2026-12-11T00:00:00Z",
    updated_at: "2026-12-11T00:00:00Z",
  });
  vi.mocked(updateSavedPaymentPreference).mockResolvedValue({
    id: 1,
    provider: "mtn_momo",
    phone_number: "0771234567",
    created_at: "2026-12-11T00:00:00Z",
    updated_at: "2026-12-11T00:00:00Z",
  });
  vi.mocked(deleteSavedPaymentPreference).mockResolvedValue(undefined);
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
    const creditCardOption = screen.getByRole("button", { name: /^Credit Card/ });
    expect(
      creditCardOption.querySelector(".sandbox-credit-card--normal"),
    ).not.toBeNull();
    expect(
      creditCardOption.querySelector(".sandbox-credit-card--compact"),
    ).not.toBeNull();
    expect(within(creditCardOption).getByText("4761 7390 0101 0010")).toBeInTheDocument();
    expect(within(creditCardOption).getByText("07/28")).toBeInTheDocument();
    expect(within(creditCardOption).getByText("123")).toBeInTheDocument();
    expect(screen.queryByText("4000 0000 0000 1018")).not.toBeInTheDocument();
    expect(screen.queryByText("Card failure")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Confirm Payment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Simulate Failed Payment" }),
    ).not.toBeInTheDocument();
    const methodPanels = container.querySelectorAll(".sandbox-payment-method-panel");
    expect(methodPanels).toHaveLength(3);
    methodPanels.forEach((panel) => {
      expect(panel.querySelector(".sandbox-payment-method-icon")).toBeNull();
    });
    const airtelPanel = container.querySelector(".sandbox-payment-brand-panel--airtel");
    expect(airtelPanel).not.toBeNull();
    expect(airtelPanel?.querySelector('img[alt="Airtel Money"]')).not.toBeNull();
    expect(airtelPanel?.querySelector(".sandbox-payment-brand-panel__label")).not.toBeNull();
    const mtnPanel = container.querySelector(".sandbox-payment-brand-panel--mtn");
    expect(mtnPanel).not.toBeNull();
    expect(mtnPanel?.querySelector('img[alt="MTN MoMo"]')).not.toBeNull();
    expect(mtnPanel?.querySelector(".sandbox-payment-brand-panel__label")).not.toBeNull();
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
      // Use a provider-matching number: 070 for Airtel, 077 for MTN.
      const phone = code === "airtel_money" ? "0701234567" : "0771234567";
      fireEvent.change(screen.getByLabelText("Mobile money number"), {
        target: { value: phone },
      });
    }

    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    if (code === "card") {
      expect(startPayment).toHaveBeenCalledWith(42, code);
    } else {
      // Mobile money goes through the PIN screen first; startPayment is not
      // called until the customer authorizes with a non-empty PIN.
      expect(startPayment).not.toHaveBeenCalled();
      expect(
        screen.getByRole("heading", { name: /Authorize/i }),
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Mobile money PIN")).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
        target: { value: "1234" },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Authorize Payment" }),
      );

      expect(startPayment).toHaveBeenCalledWith(42, code);
    }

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

  it("shows the PIN authorization step for Airtel Money", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByRole("heading", { name: /Authorize Airtel Money/i })).toBeInTheDocument();
    expect(screen.getByText("Provider: Airtel Money")).toBeInTheDocument();
    expect(screen.getByText("Phone: 0701234567")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile money PIN")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(screen.getByText(/Sandbox\/demo authorization only/i)).toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("shows the PIN authorization step for MTN Mobile Money", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByRole("heading", { name: /Authorize MTN Mobile Money/i })).toBeInTheDocument();
    expect(screen.getByText("Provider: MTN Mobile Money")).toBeInTheDocument();
    expect(screen.getByText("Phone: 0771234567")).toBeInTheDocument();
    expect(screen.getByLabelText("Mobile money PIN")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("shows only the phone number step initially and not the PIN step", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));

    const phoneInput = screen.getByLabelText("Mobile money number");
    expect(phoneInput).toBeInTheDocument();
    expect(phoneInput).toHaveAttribute("autocomplete", "off");
    expect(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    ).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Continue to pay" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Authorize Payment" }),
    ).not.toBeInTheDocument();
  });

  it("hides the phone step after a valid number and shows only the PIN step", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByLabelText("Mobile money PIN")).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money number")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Continue to pay" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Save my payment details for future purchases/i),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Provider: MTN Mobile Money")).toBeInTheDocument();
    expect(screen.getByText("Phone: 0771234567")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("does not advance to the PIN step when the phone number is invalid for the provider", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });

    expect(screen.getByLabelText("Mobile money number")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Airtel/i);
    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeDisabled();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("returns to the phone number step with the number preserved when Back is clicked", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));
    expect(await screen.findByLabelText("Mobile money PIN")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByLabelText("Mobile money number")).toHaveValue("0701234567");
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeEnabled();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("does not proceed with an empty PIN and does not call startPayment", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    // With an empty PIN, the Authorize button is disabled and startPayment is not called.
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(startPayment).not.toHaveBeenCalled();

    // Entering a valid 4-digit Airtel PIN enables the button.
    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
  });

  it("does not include the PIN in any backend request", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "airtel_money",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));

    expect(startPayment).toHaveBeenCalledWith(42, "airtel_money");
    const callArgs = vi.mocked(startPayment).mock.calls[0];
    expect(callArgs).toEqual([42, "airtel_money"]);
    expect(JSON.stringify(callArgs)).not.toContain("1234");
  });

  it("does not show the PIN step for Credit Card", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "card", label: "Card", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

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

    expect(screen.queryByRole("heading", { name: /Authorize/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(startPayment).toHaveBeenCalledWith(42, "card");
  });

  it("clears the PIN from state after authorization", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "mtn_momo",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "9999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));

    expect(startPayment).toHaveBeenCalledWith(42, "mtn_momo");
    // After authorization, navigation to the sandbox page replaces the PIN screen.
    expect(await screen.findByRole("heading", { name: "Payment Status" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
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
      target: { value: "0701234567" },
    });

    const continueButton = screen.getByRole("button", {
      name: "Continue to pay",
    });
    fireEvent.click(continueButton);

    // Mobile money goes through the PIN screen first.
    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    const authorizeButton = screen.getByRole("button", {
      name: "Authorize Payment",
    });
    fireEvent.click(authorizeButton);
    fireEvent.click(authorizeButton);

    expect(startPayment).toHaveBeenCalledOnce();
    expect(authorizeButton).toBeDisabled();
    resolvePayment({
      ...pendingPayment,
      method: "airtel_money",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    expect(
      await screen.findByRole("button", { name: "Confirm Payment" }),
    ).toBeInTheDocument();
  });

  it("shows the backend unavailable detail and keeps the payment details page", async () => {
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
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "HTTP 503, payment_method_unavailable): Airtel Money is currently unavailable. It will be available soon.",
    );
    expect(screen.getByLabelText("Mobile money PIN")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("Mobile money number")).toBeInTheDocument();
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
    ).toBeInTheDocument();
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
    ).toBeInTheDocument();
    resolveSimulation(pendingPayment);
  });

  it("shows the normal and declined sandbox test cards and simulates a failed payment", async () => {
    const failed = {
      ...pendingPayment,
      status: "FAILED" as const,
      order_status: "CANCELLED",
    };
    vi.mocked(simulateSandboxPayment).mockResolvedValue(failed);
    vi.mocked(getPaymentStatus)
      .mockResolvedValueOnce(pendingPayment)
      .mockResolvedValueOnce(failed);
    const { container } = renderPayment();

    expect(await screen.findByText("4761 7390 0101 0010")).toBeInTheDocument();
    expect(screen.getByText("4000 0000 0000 1018")).toBeInTheDocument();
    expect(screen.getAllByText("07/28")).toHaveLength(2);
    expect(screen.getAllByText("123")).toHaveLength(2);
    expect(screen.getAllByText("VISA")).toHaveLength(2);
    expect(screen.getByText("Card failure")).toBeInTheDocument();
    expect(screen.getByText("Declined")).toBeInTheDocument();
    expect(
      screen.getByText(
        "The payment is declined, so you can test your error handling.",
      ),
    ).toBeInTheDocument();
    expect(container.querySelector(".sandbox-credit-card--normal")).not.toBeNull();
    expect(container.querySelector(".sandbox-credit-card--failed")).not.toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Simulate Failed Payment" }),
    );

    expect(simulateSandboxPayment).toHaveBeenCalledWith("PAW-42-ref", "failed");
    expect(await screen.findByRole("heading", { name: "Payment failed" })).toBeInTheDocument();
    expect(screen.getByText("4000 0000 0000 1018")).toBeInTheDocument();
    expect(screen.queryByText("4761 7390 0101 0010")).not.toBeInTheDocument();
    expect(screen.queryByText("Verified Receipt")).not.toBeInTheDocument();
  });

  it("does not expose sandbox controls in production", async () => {
    vi.stubEnv("DEV", false);
    renderPayment();

    expect(await screen.findByRole("heading", { name: "Payment pending" }))
      .toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Simulate/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("4761 7390 0101 0010"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("4000 0000 0000 1018"),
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

  it("rejects an MTN number under Airtel Money", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });

    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeDisabled();
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/Airtel Money/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects an Airtel number under MTN Mobile Money", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });

    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeDisabled();
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/MTN Mobile Money/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects an invalid Uganda phone-number length", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "07712345" },
    });

    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeDisabled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/Ugandan mobile number/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("accepts a valid Airtel PIN of exactly four digits", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "airtel_money",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));
    expect(startPayment).toHaveBeenCalledWith(42, "airtel_money");
  });

  it("rejects an Airtel PIN with fewer than four digits", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "123" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/Airtel Money PIN must be exactly 4 digits/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects an Airtel PIN with more than four digits", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "12345" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/Airtel Money PIN must be exactly 4 digits/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("accepts an MTN PIN of four digits", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "mtn_momo",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));
    expect(startPayment).toHaveBeenCalledWith(42, "mtn_momo");
  });

  it("accepts an MTN PIN of five digits", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "mtn_momo",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "12345" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));
    expect(startPayment).toHaveBeenCalledWith(42, "mtn_momo");
  });

  it("rejects an MTN PIN with invalid length", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "123" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(
      await screen.findByRole("alert"),
    ).toHaveTextContent(/MTN Mobile Money PIN must be 4 or 5 digits/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects a non-numeric PIN", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "airtel_money", label: "Airtel Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /Airtel Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "abcd" },
    });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(await screen.findByRole("alert")).toHaveTextContent(/numeric PIN only/);
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("does not include the PIN in any backend request", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "mtn_momo", label: "MTN Mobile Money", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "mtn_momo",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(await screen.findByRole("button", { name: /MTN Mobile Money/i }));
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    fireEvent.change(screen.getByLabelText("Mobile money PIN"), {
      target: { value: "99999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));

    expect(startPayment).toHaveBeenCalledWith(42, "mtn_momo");
    const callArgs = vi.mocked(startPayment).mock.calls[0];
    expect(callArgs).toEqual([42, "mtn_momo"]);
    expect(JSON.stringify(callArgs)).not.toContain("99999");
  });

  it("keeps card payment unchanged and never shows the PIN step", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "card", label: "Card", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "card",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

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

    expect(screen.queryByRole("heading", { name: /Authorize/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(startPayment).toHaveBeenCalledWith(42, "card");
  });

  it("prefills saved provider and phone on a future purchase", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(getSavedPaymentPreferences).mockResolvedValue([
      {
        id: 5,
        provider: "mtn_momo",
        phone_number: "0771234567",
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ]);

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /MTN Mobile Money/i }),
    );

    const phoneInput = await screen.findByLabelText("Mobile money number");
    await waitFor(() => expect(phoneInput).toHaveValue("0771234567"));
  });

  it("saves payment details when the customer opts in", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(savePaymentPreference).toHaveBeenCalledWith(
      "airtel_money",
      "0701234567",
    );
  });

  it("does not save when the customer opts out", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    // Do not check the save checkbox.
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(savePaymentPreference).not.toHaveBeenCalled();
    expect(updateSavedPaymentPreference).not.toHaveBeenCalled();
  });

  it("updates saved details when opted in with an existing preference", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(getSavedPaymentPreferences).mockResolvedValue([
      {
        id: 7,
        provider: "airtel_money",
        phone_number: "0701234567",
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ]);

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    expect(
      await screen.findByLabelText("Mobile money number"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0741234567" },
    });
    fireEvent.click(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(updateSavedPaymentPreference).toHaveBeenCalledWith(
      7,
      "airtel_money",
      "0741234567",
    );
    expect(savePaymentPreference).not.toHaveBeenCalled();
  });

  it("does not update saved details when the customer changes details without opting in", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(getSavedPaymentPreferences).mockResolvedValue([
      {
        id: 8,
        provider: "airtel_money",
        phone_number: "0701234567",
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ]);

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    expect(
      await screen.findByLabelText("Mobile money number"),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0741234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(updateSavedPaymentPreference).not.toHaveBeenCalled();
    expect(savePaymentPreference).not.toHaveBeenCalled();
  });

  it("removes saved payment details when requested", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(getSavedPaymentPreferences).mockResolvedValue([
      {
        id: 9,
        provider: "airtel_money",
        phone_number: "0701234567",
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ]);

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    expect(
      await screen.findByLabelText("Mobile money number"),
    ).toBeInTheDocument();

    fireEvent.click(
      await screen.findByRole("button", { name: /Remove saved payment details/i }),
    );

    expect(deleteSavedPaymentPreference).toHaveBeenCalledWith(9);
  });

  it("never sends the PIN in the saved preference request", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    vi.mocked(startPayment).mockResolvedValue({
      ...pendingPayment,
      method: "airtel_money",
      payment_url: `${window.location.origin}/sandbox-pay?reference=${pendingPayment.gateway_reference}&order_id=42`,
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /Airtel Money/i }),
    );
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    // Save happens with details only, before PIN authorization.
    expect(savePaymentPreference).toHaveBeenCalledWith(
      "airtel_money",
      "0701234567",
    );
    expect(savePaymentPreference).not.toHaveBeenCalledWith(
      expect.objectContaining({ pin: expect.anything() }),
    );

    // PIN is still required and never included in startPayment.
    fireEvent.change(await screen.findByLabelText("Mobile money PIN"), {
      target: { value: "1234" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Authorize Payment" }),
    );

    expect(startPayment).toHaveBeenCalledWith(42, "airtel_money");
    const startArgs = vi.mocked(startPayment).mock.calls[0];
    expect(JSON.stringify(startArgs)).not.toContain("1234");
  });

  it("does not show the save checkbox for card payments", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: true },
        { code: "mtn_momo", label: "MTN Mobile Money", available: true },
        { code: "card", label: "Card", available: true },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });

    renderPayment("/customer/payment?order_id=42");
    fireEvent.click(
      await screen.findByRole("button", { name: /^Credit Card/ }),
    );

    expect(screen.getByLabelText("Name on card")).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Save my payment details for future purchases/i),
    ).not.toBeInTheDocument();
  });
});
