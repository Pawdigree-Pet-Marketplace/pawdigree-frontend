import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  CheckCircle,
  Clock3,
  LifeBuoy,
  RefreshCw,
  XCircle,
} from "lucide-react";
import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import { useBookingPayment } from "../../hooks/useBookingPayment";
import {
  getBookingPayment,
  type BookingPayment,
} from "../../services/bookings/bookingPaymentApi";
import "./BookingPaymentResultPage.css";

export const BOOKING_PAYMENT_POLL_MS = 4000;
// About five minutes of checking, then the customer can check again by hand.
const MAX_POLLS = 75;

function formatAmount(payment: BookingPayment) {
  if (!payment.amount) return null;
  const value = Number(payment.amount);
  const currency = payment.currency || "UGX";
  return Number.isFinite(value)
    ? `${currency} ${value.toLocaleString("en-UG", { maximumFractionDigits: 0 })}`
    : `${currency} ${payment.amount}`;
}

/**
 * Where the payment gateway sends the customer back to. It only reads the
 * payment: the gateway's own notification is what settles it.
 */
export default function BookingPaymentResultPage() {
  const { bookingId: bookingIdParam } = useParams<{ bookingId: string }>();
  const bookingId = Number(bookingIdParam);
  const validId = Number.isInteger(bookingId) && bookingId > 0;
  const payForBooking = useBookingPayment();

  const [payment, setPayment] = useState<BookingPayment | null>(null);
  const [error, setError] = useState("");
  const [gaveUp, setGaveUp] = useState(false);
  const [loading, setLoading] = useState(validId);
  const [round, setRound] = useState(0);
  const polls = useRef(0);

  useEffect(() => {
    if (!validId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    polls.current = 0;

    async function check() {
      try {
        const result = await getBookingPayment(bookingId);
        if (!active) return;
        setPayment(result);
        setError("");
        setGaveUp(false);
        setLoading(false);
        if (result.status === "PENDING") {
          polls.current += 1;
          if (polls.current < MAX_POLLS) {
            timer = setTimeout(check, BOOKING_PAYMENT_POLL_MS);
          } else {
            setGaveUp(true);
          }
        }
      } catch (err) {
        if (!active) return;
        setLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : "We couldn't check this payment. Please try again.",
        );
      }
    }

    void check();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [bookingId, validId, round]);

  const checkAgain = useCallback(() => {
    setLoading(true);
    setRound((current) => current + 1);
  }, []);

  const amount = payment ? formatAmount(payment) : null;
  const status = payment?.status;

  let tone = "waiting";
  if (status === "PAID") tone = "success";
  else if (status === "FAILED") tone = "failure";
  else if (status === "REFUND_REQUIRED") tone = "support";

  return (
    <div className="customer-dashboard-layout">
      <CustomerDashboardNav />
      <main className="customer-dashboard-main booking-payment-main">
        <section
          className={`booking-payment-card booking-payment-card--${tone}`}
          aria-live="polite"
        >
          {!validId && (
            <>
              <XCircle size={48} aria-hidden="true" />
              <h1>Booking not found</h1>
              <p role="alert">
                This payment link does not contain a valid booking.
              </p>
            </>
          )}

          {validId && loading && (
            <>
              <Clock3 size={48} aria-hidden="true" />
              <h1>Checking your payment</h1>
              <p role="status">
                One moment while we confirm it with the payment provider.
              </p>
            </>
          )}

          {validId && !loading && error && !payment && (
            <>
              <XCircle size={48} aria-hidden="true" />
              <h1>Payment status unavailable</h1>
              <p role="alert">{error}</p>
              <button
                type="button"
                className="booking-payment-button"
                onClick={checkAgain}
              >
                <RefreshCw size={16} aria-hidden="true" /> Check again
              </button>
            </>
          )}

          {validId && !loading && payment && status === "PENDING" && (
            <>
              <Clock3 size={48} aria-hidden="true" />
              <h1>Waiting for your payment</h1>
              <p>
                {gaveUp
                  ? "We haven't heard back from the payment provider yet. If you have already paid, check again in a moment."
                  : "This page updates by itself as soon as the payment provider confirms it."}
              </p>
              {gaveUp && (
                <button
                  type="button"
                  className="booking-payment-button"
                  onClick={checkAgain}
                >
                  <RefreshCw size={16} aria-hidden="true" /> Check again
                </button>
              )}
            </>
          )}

          {validId && !loading && payment && status === "PAID" && (
            <>
              <CheckCircle size={48} aria-hidden="true" />
              <h1>Payment received</h1>
              <p>Your booking #{bookingId} is paid. Thank you!</p>
            </>
          )}

          {validId && !loading && payment && status === "FAILED" && (
            <>
              <XCircle size={48} aria-hidden="true" />
              <h1>Payment failed</h1>
              <p role="alert">
                {payment.failure_reason?.trim() ||
                  "The payment did not go through. You have not been charged."}
              </p>
              <button
                type="button"
                className="booking-payment-button"
                onClick={() => payForBooking(bookingId)}
              >
                Try again
              </button>
            </>
          )}

          {validId && !loading && payment && status === "REFUND_REQUIRED" && (
            <>
              <LifeBuoy size={48} aria-hidden="true" />
              <h1>We need to look into this</h1>
              <p>
                Your payment couldn't be applied to this booking. Our support
                team will follow up with you.
              </p>
            </>
          )}

          {validId && payment && amount && (
            <dl className="booking-payment-details">
              <div>
                <dt>Booking</dt>
                <dd>#{bookingId}</dd>
              </div>
              <div>
                <dt>Amount</dt>
                <dd>{amount}</dd>
              </div>
            </dl>
          )}

          <Link className="booking-payment-link" to="/customer/bookings">
            Back to My Bookings
          </Link>
        </section>
      </main>
    </div>
  );
}
