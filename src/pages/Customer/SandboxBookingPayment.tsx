import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, PawPrint } from "lucide-react";
import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import { simulateSandboxPayment } from "../../services/payments/paymentApi";
import { bookingPaymentResultPath } from "../../services/bookings/bookingPaymentApi";
import "./SandboxPaymentPage.css";

/**
 * Development-only stand-in for the payment gateway when a booking is paid in
 * the sandbox. It settles the payment, then hands over to the result page,
 * which is the same page the real gateway sends customers back to.
 */
export default function SandboxBookingPayment({
  bookingId,
  reference,
}: {
  bookingId: string;
  reference: string;
}) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const id = Number(bookingId);
  const validBooking = Number.isInteger(id) && id > 0;
  const available =
    import.meta.env.DEV && validBooking && reference.trim() !== "";

  async function simulate(result: "success" | "failed") {
    if (lock.current || !available) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await simulateSandboxPayment(reference.trim(), result);
      navigate(bookingPaymentResultPath(id), { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit the sandbox simulation.",
      );
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="sandbox-payment-layout">
      <CustomerDashboardNav />
      <main className="sandbox-payment-main">
        <header className="sandbox-payment-heading">
          <div>
            <p className="sandbox-payment-eyebrow">PAWDIGREE SERVICES</p>
            <h1>Booking Payment</h1>
            <p>Sandbox payment for booking #{validBooking ? id : "?"}.</p>
          </div>
          <PawPrint aria-hidden="true" />
        </header>

        <section className="sandbox-payment-card">
          {available ? (
            <div className="sandbox-payment-actions">
              <p>
                Development-only sandbox simulation. No real payment is made.
              </p>
              {error && (
                <p className="sandbox-payment-error" role="alert">
                  {error}
                </p>
              )}
              <div className="sandbox-payment-action-buttons">
                <button
                  type="button"
                  className="sandbox-payment-success-button"
                  disabled={busy}
                  onClick={() => void simulate("success")}
                >
                  Confirm Payment
                </button>
                <button
                  type="button"
                  className="sandbox-payment-failed-button"
                  disabled={busy}
                  onClick={() => void simulate("failed")}
                >
                  Simulate Failed Payment
                </button>
              </div>
            </div>
          ) : (
            <p className="sandbox-payment-error" role="alert">
              {validBooking
                ? "The sandbox payment page is only available while developing, or this link is missing its payment reference."
                : "This payment link does not contain a valid booking."}
            </p>
          )}

          <div className="sandbox-payment-option-actions">
            <Link className="sandbox-payment-back-link" to="/customer/bookings">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to My Bookings
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
