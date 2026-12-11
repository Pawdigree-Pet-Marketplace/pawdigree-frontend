import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deleteSavedPaymentPreference,
  getPaymentMethods,
  getSavedPaymentPreferences,
  savePaymentPreference,
  startPayment,
  type Payment,
} from "../../services/payments/paymentApi";
import PaymentDetailsPage from "./PaymentDetailsPage";

vi.mock("../../services/payments/paymentApi", () => ({
  getPaymentMethods: vi.fn(),
  getSavedPaymentPreferences: vi.fn(),
  savePaymentPreference: vi.fn(),
  updateSavedPaymentPreference: vi.fn(),
  deleteSavedPaymentPreference: vi.fn(),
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
  method: "airtel_money",
  amount: "145000.00",
  currency: "UGX",
  status: "PENDING",
  gateway_reference: "PAW-42-ref",
  gateway_transaction_id: "track-99",
  confirmation_code: "",
  payment_channel: "",
  payment_url: "",
  paid_at: null,
  created_at: "2026-12-11T08:15:00Z",
};

function renderDetails(
  path = "/customer/payment/details/42?provider=airtel_money",
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/customer/payment/details/:orderId"
          element={<PaymentDetailsPage />}
        />
        <Route
          path="/customer/payment"
          element={<div>Payment Options</div>}
        />
        <Route path="/sandbox-pay" element={<div>Sandbox Payment Status</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(getPaymentMethods).mockResolvedValue({
    methods: [
      { code: "airtel_money", label: "Airtel Money", available: true },
      { code: "mtn_momo", label: "MTN Mobile Money", available: true },
    ],
    powered_by: "Pesapal",
    currency: "UGX",
  });
  vi.mocked(getSavedPaymentPreferences).mockResolvedValue([]);
  vi.mocked(savePaymentPreference).mockResolvedValue({
    id: 1,
    provider: "airtel_money",
    phone_number: "0701234567",
    created_at: "2026-12-11T00:00:00Z",
    updated_at: "2026-12-11T00:00:00Z",
  });
  vi.mocked(deleteSavedPaymentPreference).mockResolvedValue(undefined);
  vi.mocked(startPayment).mockResolvedValue({
    ...pendingPayment,
    payment_url: `${window.location.origin}/sandbox-pay?reference=PAW-42-ref&order_id=42`,
  });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("PaymentDetailsPage", () => {
  it("shows only the phone number step initially", async () => {
    renderDetails();

    const phoneInput = screen.getByLabelText("Mobile money number");
    expect(phoneInput).toBeInTheDocument();
    expect(phoneInput).toHaveAttribute("autocomplete", "off");
    expect(screen.getByText("Provider: Airtel Money")).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    ).not.toBeChecked();
    expect(
      screen.getByText(/Your selected payment method and phone number will/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to pay" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Authorize Payment" }),
    ).not.toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("moves to only the PIN step after a valid phone number", async () => {
    renderDetails();
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(await screen.findByLabelText("Mobile money PIN")).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile money number")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Save my payment details for future purchases/i),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Phone: 0701234567")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("does not advance when the phone number is invalid for the selected provider", async () => {
    renderDetails();
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(/Airtel/i);
    expect(screen.getByRole("button", { name: "Continue to pay" })).toBeDisabled();
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("returns to the phone step with the number preserved via Back", async () => {
    renderDetails();
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));
    expect(await screen.findByLabelText("Mobile money PIN")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    expect(screen.getByLabelText("Mobile money number")).toHaveValue("0701234567");
    expect(screen.queryByLabelText("Mobile money PIN")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to pay" })).toBeEnabled();
    expect(startPayment).not.toHaveBeenCalled();
  });

  it("rejects a five digit Airtel PIN and accepts four digits", async () => {
    renderDetails();
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    const pinInput = await screen.findByLabelText("Mobile money PIN");
    fireEvent.change(pinInput, { target: { value: "12345" } });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Airtel Money PIN must be exactly 4 digits.",
    );

    fireEvent.change(pinInput, { target: { value: "1234" } });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
  });

  it("accepts a five digit MTN PIN", async () => {
    renderDetails("/customer/payment/details/42?provider=mtn_momo");
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0771234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    const pinInput = await screen.findByLabelText("Mobile money PIN");
    fireEvent.change(pinInput, { target: { value: "12345" } });
    expect(screen.getByRole("button", { name: "Authorize Payment" })).toBeEnabled();
  });

  it("prefills the saved phone number and can remove the saved preference", async () => {
    vi.mocked(getSavedPaymentPreferences).mockResolvedValue([
      {
        id: 9,
        provider: "airtel_money",
        phone_number: "0751234567",
        created_at: "2026-12-11T00:00:00Z",
        updated_at: "2026-12-11T00:00:00Z",
      },
    ]);
    renderDetails();

    const phoneInput = screen.getByLabelText("Mobile money number");
    await waitFor(() => expect(phoneInput).toHaveValue("0751234567"));

    fireEvent.click(
      await screen.findByRole("button", { name: /Remove saved payment details/i }),
    );
    expect(deleteSavedPaymentPreference).toHaveBeenCalledWith(9);
    await waitFor(() => expect(phoneInput).toHaveValue(""));
  });

  it("never includes the PIN in saved preference or start payment requests", async () => {
    renderDetails();
    fireEvent.change(screen.getByLabelText("Mobile money number"), {
      target: { value: "0701234567" },
    });
    fireEvent.click(
      screen.getByLabelText(/Save my payment details for future purchases/i),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue to pay" }));

    expect(savePaymentPreference).toHaveBeenCalledWith("airtel_money", "0701234567");
    expect(JSON.stringify(vi.mocked(savePaymentPreference).mock.calls)).not.toContain("9876");

    fireEvent.change(await screen.findByLabelText("Mobile money PIN"), {
      target: { value: "9876" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Authorize Payment" }));

    expect(await screen.findByText("Sandbox Payment Status")).toBeInTheDocument();
    expect(startPayment).toHaveBeenCalledWith(42, "airtel_money");
    expect(JSON.stringify(vi.mocked(startPayment).mock.calls)).not.toContain("9876");
  });

  it("shows an error and a way back for an invalid provider", async () => {
    renderDetails("/customer/payment/details/42?provider=bitcoin");

    expect(screen.getByRole("alert")).toHaveTextContent(/valid order and payment method/i);
    expect(screen.queryByLabelText("Mobile money number")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to Payment Options/i }),
    ).toHaveAttribute("href", "/customer/payment?order_id=42");
  });

  it("shows credit card form when provider is card", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [{ code: "card", label: "Card", available: true }],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    renderDetails("/customer/payment/details/42?provider=card");

    expect(await screen.findByLabelText("Name on card")).toBeInTheDocument();
    expect(screen.getByLabelText("Card number")).toBeInTheDocument();
    expect(screen.getByLabelText("Expiry date")).toBeInTheDocument();
    expect(screen.getByLabelText("Security code")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue to pay" })).toBeDisabled();
  });

  it("shows an error when the selected method is unavailable", async () => {
    vi.mocked(getPaymentMethods).mockResolvedValue({
      methods: [
        { code: "airtel_money", label: "Airtel Money", available: false },
      ],
      powered_by: "Pesapal",
      currency: "UGX",
    });
    renderDetails();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /currently unavailable/i,
    );
    await waitFor(() =>
      expect(screen.queryByLabelText("Mobile money number")).not.toBeInTheDocument(),
    );
  });
});
