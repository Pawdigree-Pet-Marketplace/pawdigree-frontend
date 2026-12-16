import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import BookingPaymentResultPage from "./BookingPaymentResultPage";
import { FeedbackProvider } from "../../components/feedback";
import { getBookingPayment } from "../../services/bookings/bookingPaymentApi";

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({
    default: () => <nav aria-label="Customer navigation" />,
  }),
);
vi.mock(
  "../../services/bookings/bookingPaymentApi",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../services/bookings/bookingPaymentApi")
    >()),
    getBookingPayment: vi.fn(),
    startBookingPayment: vi.fn(),
  }),
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/customer/booking-payment/result/12"]}>
      <FeedbackProvider>
        <Routes>
          <Route
            path="/customer/booking-payment/result/:bookingId"
            element={<BookingPaymentResultPage />}
          />
        </Routes>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

describe("BookingPaymentResultPage", () => {
  it("confirms a paid booking", async () => {
    vi.mocked(getBookingPayment).mockResolvedValue({
      status: "PAID",
      amount: "50000.00",
      currency: "UGX",
    });
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Payment received" }),
    ).toBeInTheDocument();
    expect(screen.getByText("UGX 50,000")).toBeInTheDocument();
  });

  it("shows the failure reason and a Try again button", async () => {
    vi.mocked(getBookingPayment).mockResolvedValue({
      status: "FAILED",
      failure_reason: "Insufficient funds.",
    });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Insufficient funds.",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("tells the customer support will follow up when a refund is required", async () => {
    vi.mocked(getBookingPayment).mockResolvedValue({
      status: "REFUND_REQUIRED",
    });
    renderPage();
    expect(
      await screen.findByText(/support team will follow up/i),
    ).toBeInTheDocument();
  });

  it("keeps waiting while the payment is pending", async () => {
    vi.mocked(getBookingPayment).mockResolvedValue({ status: "PENDING" });
    renderPage();
    expect(
      await screen.findByRole("heading", { name: "Waiting for your payment" }),
    ).toBeInTheDocument();
  });
});
