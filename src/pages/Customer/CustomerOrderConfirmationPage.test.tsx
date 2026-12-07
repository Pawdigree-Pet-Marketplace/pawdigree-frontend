import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CustomerOrderConfirmationPage from "./CustomerOrderConfirmationPage";
import {
  getCustomerOrderById,
  type CustomerOrder,
} from "../../services/orders/orderApi";

vi.mock("../../services/orders/orderApi", () => ({
  getCustomerOrderById: vi.fn(),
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

function PaymentDestination() {
  const location = useLocation();
  return (
    <div data-testid="payment-destination">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderConfirmation(path = "/customer/order-confirmation/42") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/customer/order-confirmation/:orderId"
          element={<CustomerOrderConfirmationPage />}
        />
        <Route path="/customer/payment" element={<PaymentDestination />} />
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
  vi.mocked(getCustomerOrderById).mockResolvedValue(order);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CustomerOrderConfirmationPage", () => {
  it("shows the order review without presenting a gateway as a payment method", async () => {
    renderConfirmation();

    expect(await screen.findByRole("heading", { name: "Confirm Your Order" }))
      .toBeInTheDocument();
    expect(screen.getByText("#42")).toBeInTheDocument();
    expect(screen.getByText("UGX 145,000.00")).toBeInTheDocument();
    expect(screen.getByText("Choose on the next step")).toBeInTheDocument();
    expect(
      screen.getByText(/choose an available payment option on the next step/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to Payment Options" }),
    ).toBeEnabled();
  });

  it("continues to payment options with the order ID", async () => {
    renderConfirmation();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Continue to Payment Options",
      }),
    );

    expect(await screen.findByTestId("payment-destination"))
      .toHaveTextContent("/customer/payment?order_id=42");
  });

  it("does not allow a non-pending order to continue to payment", async () => {
    vi.mocked(getCustomerOrderById).mockResolvedValue({
      ...order,
      status: "PAID",
    });
    renderConfirmation();

    expect(
      await screen.findByRole("button", {
        name: "Continue to Payment Options",
      }),
    ).toBeDisabled();
  });

  it("rejects an invalid order ID", async () => {
    renderConfirmation("/customer/order-confirmation/not-an-id");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "order reference",
    );
    expect(getCustomerOrderById).not.toHaveBeenCalled();
  });

});
