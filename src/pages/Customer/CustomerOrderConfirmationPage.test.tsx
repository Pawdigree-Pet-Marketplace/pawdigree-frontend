import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CustomerOrderConfirmationPage from "./CustomerOrderConfirmationPage";
import { useCart } from "../../context/CartContext";
import {
  getCustomerOrderById,
  type CustomerOrder,
} from "../../services/orders/orderApi";
import {
  getPaymentStatus,
  simulateSandboxPayment,
  startPayment,
  type Payment,
} from "../../services/payments/paymentApi";

vi.mock("../../context/CartContext", () => ({
  useCart: vi.fn(),
}));

vi.mock("../../services/orders/orderApi", () => ({
  getCustomerOrderById: vi.fn(),
}));

vi.mock("../../services/payments/paymentApi", () => ({
  getPaymentStatus: vi.fn(),
  simulateSandboxPayment: vi.fn(),
  startPayment: vi.fn(),
}));

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({ default: () => <nav aria-label="Customer navigation" /> }),
);

const order: CustomerOrder = {
  id: 42,
  status: "PENDING_PAYMENT",
  items_subtotal: "145000.00",
  total_amount: "145000.00",
  expires_at: null,
  shipping_name: "Alex Customer",
  shipping_phone: "+256700000000",
  shipping_address: "12 Market Road",
  shipping_city_district: "Wakiso, Entebbe",
  notes: "",
  created_at: "2026-11-29T08:00:00Z",
  vendor_orders: [],
};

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
  payment_url: `${window.location.origin}/sandbox-pay?reference=PAW-42-ref&order_id=42`,
  paid_at: null,
  created_at: "2026-11-29T08:15:00Z",
};

const refreshCart = vi.fn<() => Promise<void>>();

function renderConfirmation(path = "/customer/order-confirmation/42") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/customer/order-confirmation/:orderId"
          element={<CustomerOrderConfirmationPage />}
        />
        <Route path="/customer/payment" element={<div>Payment Options</div>} />
        <Route path="/sandbox-pay" element={<div>Sandbox Status</div>} />
        <Route
          path="/payment/result/:orderId"
          element={<div>Payment Result</div>}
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
  vi.mocked(getCustomerOrderById).mockResolvedValue(order);
  vi.mocked(startPayment).mockResolvedValue(payment);
  vi.mocked(simulateSandboxPayment).mockResolvedValue(payment);
  vi.mocked(getPaymentStatus).mockResolvedValue(payment);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CustomerOrderConfirmationPage", () => {
  it("shows only the minimal final payment review", async () => {
    renderConfirmation();

    expect(await screen.findByRole("heading", { name: "Confirm Your Order" }))
      .toBeInTheDocument();
    expect(screen.getByText("#42")).toBeInTheDocument();
    expect(screen.getByText("UGX 145,000.00")).toBeInTheDocument();
    expect(screen.getByText("Pesapal")).toBeInTheDocument();
    expect(
      screen.getByText(/does not collect card or mobile-money credentials/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm Payment" }),
    ).toBeEnabled();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("starts only on confirmation using pesapal and the existing order ID", async () => {
    renderConfirmation();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Confirm Payment",
      }),
    );

    await waitFor(() => {
      expect(startPayment).toHaveBeenCalledWith(42, "pesapal");
      expect(simulateSandboxPayment).toHaveBeenCalledWith(
        "PAW-42-ref",
        "success",
      );
      expect(getPaymentStatus).toHaveBeenCalledWith(42);
    });
  });

  it("verifies the backend payment and proceeds directly to the receipt", async () => {
    const paid = {
      ...payment,
      status: "PAID" as const,
      order_status: "PAID",
    };
    vi.mocked(startPayment).mockResolvedValue({
      ...payment,
      payment_url: `${window.location.origin}/sandbox-pay?reference=ref-99&order_id=42`,
    });
    vi.mocked(simulateSandboxPayment).mockResolvedValue(paid);
    vi.mocked(getPaymentStatus).mockResolvedValue(paid);
    renderConfirmation();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Confirm Payment",
      }),
    );

    await waitFor(() => {
      expect(simulateSandboxPayment).toHaveBeenCalledWith(
        "PAW-42-ref",
        "success",
      );
    });
    expect(await screen.findByText("Verified Receipt")).toBeInTheDocument();
    expect(screen.queryByText("Sandbox Status")).not.toBeInTheDocument();
    expect(screen.queryByText("Payment Result")).not.toBeInTheDocument();
    expect(refreshCart).toHaveBeenCalledOnce();
  });

  it("prevents duplicate payment initiation", async () => {
    let resolvePayment!: (value: Payment) => void;
    vi.mocked(startPayment).mockReturnValue(
      new Promise((resolve) => {
        resolvePayment = resolve;
      }),
    );
    renderConfirmation();
    const button = await screen.findByRole("button", {
      name: "Confirm Payment",
    });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(startPayment).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Confirming payment..." }),
    ).toBeDisabled();
    resolvePayment(payment);
  });

  it("returns to payment options without starting payment", async () => {
    renderConfirmation();

    fireEvent.click(
      await screen.findByRole("link", { name: "Back to Payment Options" }),
    );

    expect(screen.getByText("Payment Options")).toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects an invalid order ID", async () => {
    renderConfirmation("/customer/order-confirmation/not-an-id");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "order reference",
    );
    expect(getCustomerOrderById).not.toHaveBeenCalled();
  });

  it("does not show a receipt when the backend verifies an unsuccessful payment", async () => {
    const failed = {
      ...payment,
      status: "FAILED" as const,
      order_status: "CANCELLED",
    };
    vi.mocked(simulateSandboxPayment).mockResolvedValue({
      ...failed,
      status: "PAID",
    });
    vi.mocked(getPaymentStatus).mockResolvedValue(failed);
    renderConfirmation();

    fireEvent.click(
      await screen.findByRole("button", { name: "Confirm Payment" }),
    );

    expect(await screen.findByText("Payment Result")).toBeInTheDocument();
    expect(screen.queryByText("Verified Receipt")).not.toBeInTheDocument();
  });
});
