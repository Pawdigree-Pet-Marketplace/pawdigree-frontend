import SkeletonRows from "../../components/common/SkeletonRows";
import { useEffect, useState } from "react";
import { ArrowRight, Clock3, PawPrint, Sparkles } from "lucide-react";
import { Link, useLocation, useParams } from "react-router-dom";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import {
  getPaymentStatus,
  type Payment,
} from "../../services/payments/paymentApi";
import "./CustomerReceiptPage.css";

function formatAmount(payment: Payment) {
  const amount = Number(payment.amount);
  return Number.isFinite(amount)
    ? `${payment.currency} ${amount.toLocaleString("en-UG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `${payment.currency} ${payment.amount}`;
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-UG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getGatewayLabel(method: string) {
  return method.toLowerCase() === "pesapal" ? "Pesapal" : method;
}

export default function CustomerReceiptPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const location = useLocation();
  const cartRefreshError =
    location.state &&
    typeof location.state === "object" &&
    "cartRefreshError" in location.state &&
    typeof location.state.cartRefreshError === "string"
      ? location.state.cartRefreshError
      : "";
  const parsedOrderId = Number(orderId);
  const validOrderId =
    Boolean(orderId) && Number.isInteger(parsedOrderId) && parsedOrderId > 0;
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(validOrderId);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!validOrderId) return () => {
      active = false;
    };

    async function loadPayment() {
      setLoading(true);
      setError("");
      try {
        const result = await getPaymentStatus(parsedOrderId);
        if (!active) return;
        if (result.order !== parsedOrderId) {
          throw new Error(
            "The backend payment status does not match this order.",
          );
        }
        setPayment(result);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to verify this payment.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPayment();
    return () => {
      active = false;
    };
  }, [parsedOrderId, validOrderId]);

  const currentPayment =
    payment?.order === parsedOrderId ? payment : null;
  const isPaid = currentPayment?.status === "PAID";
  const paymentDate = currentPayment
    ? formatDate(currentPayment.paid_at)
    : null;

  return (
    <div className="customer-receipt-layout">
      <CustomerDashboardNav />
      <main className="customer-receipt-main">
        <header className="customer-receipt-hero">
          <div className="customer-receipt-hero-copy">
            <p className="customer-receipt-eyebrow">PAWDIGREE PET STORE</p>
            <h1>Payment Receipt</h1>
            <p>A verified record of your Pawdigree purchase.</p>
          </div>
          <div className="customer-receipt-hero-art" aria-hidden="true">
            <PawPrint />
            <Sparkles />
          </div>
        </header>

        {cartRefreshError && (
          <p className="customer-receipt-warning" role="alert">
            {cartRefreshError}
          </p>
        )}

        {loading && (
          <section className="customer-receipt-unavailable" role="status">
            <Clock3 size={34} aria-hidden="true" />
            <h1>Verifying payment</h1>
            <p>Checking the latest payment status with Pawdigree.</p><SkeletonRows count={2} media="none" />
          </section>
        )}

        {!loading && error && (
          <section className="customer-receipt-unavailable" role="alert">
            <h1>Payment could not be verified</h1>
            <p>{error}</p>
            <Link to="/customer/orders" className="customer-receipt-primary">
              View My Orders
            </Link>
          </section>
        )}

        {!loading && !error && (!validOrderId || !currentPayment) && (
          <section className="customer-receipt-unavailable">
            <h1>A confirmed receipt is not available</h1>
            <p>The payment for this order could not be confirmed.</p>
            <Link to="/customer/orders" className="customer-receipt-primary">
              View My Orders
            </Link>
          </section>
        )}

        {!loading && !error && currentPayment && !isPaid && (
          <section className="customer-receipt-unavailable">
            <h1>No receipt yet</h1>
            <p>
              The backend reports payment status{" "}
              <strong>{currentPayment.status}</strong>.
              A receipt is available only after payment is confirmed as PAID.
            </p>
            <Link
              to={`/customer/orders/${currentPayment.order}`}
              className="customer-receipt-primary"
            >
              View Order Details
            </Link>
          </section>
        )}

        {!loading && !error && currentPayment && isPaid && (
          <>
            <article
              className="customer-receipt-paper"
              aria-label="Verified payment receipt"
            >
              <header className="customer-receipt-paper-header">
                <PawPrint size={21} aria-hidden="true" />
                <p>PAWDIGREE PET STORE</p>
              </header>

              <dl className="customer-receipt-meta">
                {currentPayment.gateway_reference && (
                  <div>
                    <dt>Receipt / reference number</dt>
                    <dd>{currentPayment.gateway_reference}</dd>
                  </div>
                )}
                {paymentDate && (
                  <div>
                    <dt>Payment date and time</dt>
                    <dd>{paymentDate}</dd>
                  </div>
                )}
                <div>
                  <dt>Payment status</dt>
                  <dd className="customer-receipt-status">PAID / CONFIRMED</dd>
                </div>
                <div>
                  <dt>Payment method / gateway</dt>
                  <dd>{getGatewayLabel(currentPayment.method)}</dd>
                </div>
              </dl>

              <div className="customer-receipt-total">
                <span>TOTAL AMOUNT PAID</span>
                <strong>{formatAmount(currentPayment)}</strong>
              </div>

              {(currentPayment.gateway_transaction_id ||
                currentPayment.confirmation_code ||
                currentPayment.payment_channel) && (
                <section className="customer-receipt-transaction">
                  <h2>Transaction information</h2>
                  <dl>
                    {currentPayment.gateway_transaction_id && (
                      <div>
                        <dt>Gateway transaction ID</dt>
                        <dd>{currentPayment.gateway_transaction_id}</dd>
                      </div>
                    )}
                    {currentPayment.confirmation_code && (
                      <div>
                        <dt>Confirmation code</dt>
                        <dd>{currentPayment.confirmation_code}</dd>
                      </div>
                    )}
                    {currentPayment.payment_channel && (
                      <div>
                        <dt>Payment channel</dt>
                        <dd>{currentPayment.payment_channel}</dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}

              <p className="customer-receipt-confirmation">
                Payment has been verified by Pawdigree&apos;s backend. Thank you
                for your purchase.
              </p>
            </article>

            <nav className="customer-receipt-actions" aria-label="Receipt actions">
              <Link
                to={`/customer/tracking/${currentPayment.order}`}
                className="customer-receipt-primary"
              >
                Continue to Order Tracking
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
