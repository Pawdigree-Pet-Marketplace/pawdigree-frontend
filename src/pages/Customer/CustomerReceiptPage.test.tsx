import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import CustomerReceiptPage from "./CustomerReceiptPage";
import {
  getPaymentStatus,
  type Payment,
} from "../../services/payments/paymentApi";

vi.mock("../../services/payments/paymentApi", () => ({
  getPaymentStatus: vi.fn(),
}));

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({ default: () => <nav aria-label="Customer navigation" /> }),
);

const payment: Payment = {
  id: 99,
  order: 42,
  order_status: "PAID",
  order_expires_at: null,
  method: "pesapal",
  amount: "145000.00",
  currency: "UGX",
  status: "PAID",
  gateway_reference: "PAW-42-ref",
  gateway_transaction_id: "track-99",
  confirmation_code: "CONF123",
  payment_channel: "MtnUganda",
  payment_url: "",
  paid_at: "2026-11-29T08:30:00Z",
  created_at: "2026-11-29T08:15:00Z",
};

function renderReceipt(path = "/customer/receipt/42") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/customer/receipt" element={<CustomerReceiptPage />} />
        <Route
          path="/customer/receipt/:orderId"
          element={<CustomerReceiptPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(getPaymentStatus).mockResolvedValue(payment);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CustomerReceiptPage", () => {
  it("renders a conventional receipt from a fresh backend-confirmed payment", async () => {
    renderReceipt();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Payment Receipt",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { name: "Payment Receipt" }),
    ).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Pawdigree logo" }))
      .toHaveAttribute("src", expect.stringContaining("icon-logo"));
    expect(screen.getAllByText("PAWDIGREE PET STORE")).toHaveLength(2);
    expect(screen.getByText("Receipt number")).toBeInTheDocument();
    expect(
      screen.queryByText("Receipt / reference number"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("PAW-42-ref")).toBeInTheDocument();
    expect(screen.getByText("PAID")).toBeInTheDocument();
    expect(screen.queryByText("PAID / CONFIRMED")).not.toBeInTheDocument();
    expect(screen.getByText("Payment date and time")).toBeInTheDocument();
    expect(screen.getByText("Payment method")).toBeInTheDocument();
    expect(
      screen.queryByText("Payment method / gateway"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Pesapal")).toBeInTheDocument();
    expect(screen.getByText("track-99")).toBeInTheDocument();
    expect(screen.getByText("CONF123")).toBeInTheDocument();
    expect(screen.queryByText("Payment channel")).not.toBeInTheDocument();
    expect(screen.queryByText("MtnUganda")).not.toBeInTheDocument();
    expect(screen.getByText(/145,000\.00/)).toBeInTheDocument();
    const receipt = screen.getByRole("article", {
      name: "Verified payment receipt",
    });
    expect(receipt.lastElementChild).toHaveClass("customer-receipt-total");
    expect(
      screen.getByText(/verified by Pawdigree's backend/),
    ).toBeInTheDocument();
    expect(screen.queryByText("#42")).not.toBeInTheDocument();
    expect(getPaymentStatus).toHaveBeenCalledWith(42);
    expect(
      screen.getByRole("link", { name: /Continue to Order Tracking/ }),
    ).toHaveAttribute("href", "/customer/tracking/42");
  });

  it.each([
    ["airtel_money", "Airtel Money"],
    ["mtn_momo", "MTN Mobile Money"],
    ["card", "Card"],
  ])("displays the backend payment method %s as %s", async (method, label) => {
    vi.mocked(getPaymentStatus).mockResolvedValue({
      ...payment,
      method,
    });

    renderReceipt();

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  it.each(["PENDING", "FAILED"] as const)(
    "does not render a receipt for %s payment",
    async (status) => {
      vi.mocked(getPaymentStatus).mockResolvedValue({
        ...payment,
        status,
      });

      renderReceipt();

      expect(
        await screen.findByRole("heading", { name: "No receipt yet" }),
      ).toBeInTheDocument();
      expect(screen.getByText(status)).toBeInTheDocument();
      expect(screen.queryByText("PAW-42-ref")).not.toBeInTheDocument();
    },
  );

  it("omits optional transaction details when the backend leaves them empty", async () => {
    vi.mocked(getPaymentStatus).mockResolvedValue({
      ...payment,
      gateway_transaction_id: "",
      confirmation_code: "",
    });

    renderReceipt();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Payment Receipt",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Transaction information")).not.toBeInTheDocument();
    expect(screen.queryByText("track-99")).not.toBeInTheDocument();
    expect(screen.queryByText("CONF123")).not.toBeInTheDocument();
    expect(screen.queryByText("MtnUganda")).not.toBeInTheDocument();
  });

  it("rejects a payment response that belongs to a different order", async () => {
    vi.mocked(getPaymentStatus).mockResolvedValue({
      ...payment,
      order: 43,
    });

    renderReceipt();

    expect(
      await screen.findByRole("heading", {
        name: "Payment could not be verified",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("PAW-42-ref")).not.toBeInTheDocument();
  });

  it("does not display receipt content on the legacy route without an order ID", () => {
    renderReceipt("/customer/receipt");

    expect(
      screen.getByRole("heading", {
        name: "A confirmed receipt is not available",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Payment Receipt",
      }),
    ).toBeInTheDocument();
    expect(getPaymentStatus).not.toHaveBeenCalled();
  });
});
