import SkeletonRows from "../../components/common/SkeletonRows";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  LockKeyhole,
  PawPrint,
  Sparkles,
} from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import { useCart } from "../../context/CartContext";
import {
  getCustomerOrderById,
  type CustomerOrder,
} from "../../services/orders/orderApi";
import {
  getPaymentStatus,
  simulateSandboxPayment,
  startPayment,
} from "../../services/payments/paymentApi";
import "./CustomerOrderConfirmationPage.css";

function formatPrice(price: string | number, currency = "UGX") {
  const amount = Number(price);
  return Number.isFinite(amount)
    ? `${currency} ${amount.toLocaleString("en-UG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `${currency} ${price}`;
}

export default function CustomerOrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const parsedOrderId = Number(orderId);
  const validOrderId =
    Boolean(orderId) && Number.isInteger(parsedOrderId) && parsedOrderId > 0;
  const navigate = useNavigate();
  const { refreshCart } = useCart();
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(validOrderId);
  const [error, setError] = useState("");
  const [paymentStarting, setPaymentStarting] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const paymentStartInProgress = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadOrder() {
      if (!validOrderId) return;

      try {
        const result = await getCustomerOrderById(parsedOrderId);
        if (active) setOrder(result);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load this order. Please try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOrder();
    return () => {
      active = false;
    };
  }, [parsedOrderId, validOrderId]);

  async function confirmAndStartPayment() {
    if (
      !order ||
      order.status !== "PENDING_PAYMENT" ||
      paymentStartInProgress.current
    ) {
      return;
    }

    paymentStartInProgress.current = true;
    setPaymentStarting(true);
    setPaymentError("");

    try {
      const result = await startPayment(order.id, "pesapal");
      if (result.order !== order.id) {
        throw new Error(
          "The payment returned by the backend does not match this order.",
        );
      }
      if (!result.payment_url) {
        throw new Error("The backend did not return a payment URL.");
      }

      let paymentUrl: URL;
      try {
        paymentUrl = new URL(result.payment_url, window.location.origin);
      } catch {
        throw new Error("The backend returned an invalid payment URL.");
      }
      if (paymentUrl.protocol !== "http:" && paymentUrl.protocol !== "https:") {
        throw new Error("The backend returned an unsupported payment URL.");
      }

      if (import.meta.env.DEV && paymentUrl.pathname === "/sandbox-pay") {
        if (!result.gateway_reference.trim()) {
          throw new Error("The backend did not return a payment reference.");
        }

        const simulated = await simulateSandboxPayment(
          result.gateway_reference,
          "success",
        );
        if (simulated.order !== order.id) {
          throw new Error(
            "The simulated payment returned by the backend does not match this order.",
          );
        }

        const verified = await getPaymentStatus(order.id);
        if (verified.order !== order.id) {
          throw new Error(
            "The payment status returned by the backend does not match this order.",
          );
        }

        if (verified.status === "PAID") {
          let cartRefreshError: string | undefined;
          try {
            await refreshCart();
          } catch {
            cartRefreshError =
              "Payment was confirmed, but the cart could not refresh.";
          }
          navigate(`/customer/receipt/${order.id}`, {
            replace: true,
            state: cartRefreshError ? { cartRefreshError } : undefined,
          });
          return;
        }

        navigate(`/payment/result/${order.id}`, { replace: true });
        return;
      }

      if (paymentUrl.origin === window.location.origin) {
        navigate(`${paymentUrl.pathname}${paymentUrl.search}${paymentUrl.hash}`);
        return;
      }

      window.location.assign(paymentUrl.toString());
    } catch (startError) {
      paymentStartInProgress.current = false;
      setPaymentStarting(false);
      setPaymentError(
        startError instanceof Error
          ? startError.message
          : "Unable to start payment. Please try again.",
      );
    }
  }

  return (
    <div className="customer-order-confirmation-layout">
      <CustomerDashboardNav />
      <main className="customer-order-confirmation-main">
        <header className="customer-order-confirmation-hero">
          <div>
            <p className="customer-order-confirmation-eyebrow">
              PAWDIGREE PET STORE
            </p>
            <h1>Confirm Your Order</h1>
            <p>Review the payment summary before continuing securely.</p>
          </div>
          <div className="customer-order-confirmation-hero-art" aria-hidden="true">
            <CheckCircle2 />
            <PawPrint />
            <Sparkles />
          </div>
        </header>

        {loading && <div className="customer-order-confirmation-loading" role="status" aria-label="Loading your order"><span className="skeleton-visually-hidden">Loading your order...</span><SkeletonRows count={3} /></div>}
        {!loading && error && (
          <section className="customer-order-confirmation-state" role="alert">
            <h2>Unable to load order</h2>
            <p>{error}</p>
            <Link to="/customer/orders">Return to My Orders</Link>
          </section>
        )}
        {!loading && !error && !validOrderId && (
          <section className="customer-order-confirmation-state" role="alert">
            <h2>Invalid order reference</h2>
            <p>The order reference in this link is not valid.</p>
            <Link to="/customer/orders">Return to My Orders</Link>
          </section>
        )}

        {!loading && !error && order && (
          <section className="customer-order-confirmation-panel customer-order-confirmation-final">
            <dl>
              <div>
                <dt>Order reference</dt>
                <dd>#{order.id}</dd>
              </div>
              <div>
                <dt>Amount payable</dt>
                <dd>{formatPrice(order.total_amount, "UGX")}</dd>
              </div>
              <div>
                <dt>Currency</dt>
                <dd>UGX</dd>
              </div>
              <div>
                <dt>Payment gateway</dt>
                <dd>Pesapal</dd>
              </div>
            </dl>

            <p className="customer-order-confirmation-secure-note">
              <LockKeyhole size={18} aria-hidden="true" />
              Payment will be completed securely through Pesapal. Pawdigree
              does not collect card or mobile-money credentials.
            </p>

            {paymentError && (
              <p className="customer-order-confirmation-error" role="alert">
                {paymentError}
              </p>
            )}
            {order.status !== "PENDING_PAYMENT" && (
              <p role="status">
                This order is {order.status.replaceAll("_", " ")} and cannot
                continue to payment.
              </p>
            )}

            <nav
              className="customer-order-confirmation-actions"
              aria-label="Payment confirmation actions"
            >
              <Link
                to={`/customer/payment?order_id=${order.id}`}
                className="customer-order-confirmation-secondary"
              >
                <ArrowLeft size={17} aria-hidden="true" />
                Back to Payment Options
              </Link>
              <button
                type="button"
                className="customer-order-confirmation-primary-button"
                disabled={
                  order.status !== "PENDING_PAYMENT" || paymentStarting
                }
                onClick={() => void confirmAndStartPayment()}
              >
                {paymentStarting
                  ? "Confirming payment..."
                  : "Confirm Payment"}
              </button>
            </nav>
          </section>
        )}
      </main>
    </div>
  );
}
