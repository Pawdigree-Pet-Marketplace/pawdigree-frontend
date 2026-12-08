import SkeletonRows from "../../components/common/SkeletonRows";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  LockKeyhole,
  PawPrint,
  Sparkles,
} from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import {
  getCustomerOrderById,
  type CustomerOrder,
} from "../../services/orders/orderApi";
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
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(validOrderId);
  const [error, setError] = useState("");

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
                <dt>Payment method</dt>
                <dd>Choose on the next step</dd>
              </div>
            </dl>

            <p className="customer-order-confirmation-secure-note">
              <LockKeyhole size={18} aria-hidden="true" />
              Choose an available payment option on the next step. Payment
              status is verified by Pawdigree&apos;s backend.
            </p>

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
                to="/customer/orders"
                className="customer-order-confirmation-secondary"
              >
                <ArrowLeft size={17} aria-hidden="true" />
                Back to My Orders
              </Link>
              <button
                type="button"
                className="customer-order-confirmation-primary-button"
                disabled={order.status !== "PENDING_PAYMENT"}
                onClick={() =>
                  navigate(`/customer/payment?order_id=${order.id}`)
                }
              >
                Continue to Payment Options
              </button>
            </nav>
          </section>
        )}
      </main>
    </div>
  );
}
