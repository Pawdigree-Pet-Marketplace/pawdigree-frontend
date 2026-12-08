import SkeletonRows from "../../components/common/SkeletonRows";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle,
  Clock3,
  CreditCard,
  PawPrint,
  Smartphone,
  XCircle,
} from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import { useCart } from "../../context/CartContext";
import {
  getPaymentMethods,
  getPaymentStatus,
  simulateSandboxPayment,
  startPayment,
  PaymentApiError,
  type Payment,
  type PaymentMethod,
  type PaymentMethodsResponse,
} from "../../services/payments/paymentApi";
import "./SandboxPaymentPage.css";

const PAYMENT_STATUS_INTERVAL_MS = 5000;
const MAX_PENDING_POLLS = 12;

const SUPPORTED_PAYMENT_METHOD_CODES = new Set([
  "airtel_money",
  "mtn_momo",
  "card",
]);

function formatAmount(amount: string, currency: string) {
  const value = Number(amount);
  return Number.isFinite(value)
    ? `${currency} ${value.toLocaleString("en-UG", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `${currency} ${amount}`;
}

function getStatusMessage(payment: Payment) {
  switch (payment.status) {
    case "PAID":
      return {
        title: "Payment confirmed",
        description:
          "The backend has verified this payment. Your receipt is available.",
      };
    case "FAILED":
      return {
        title: "Payment failed",
        description:
          "The backend reports that payment was unsuccessful. The unpaid order was cancelled or its stock released.",
      };
    case "REFUND_REQUIRED":
      return {
        title: "Payment requires support",
        description:
          "The payment requires support intervention and could not be verified for a successful receipt.",
      };
    case "REFUNDED":
      return {
        title: "Payment refunded",
        description:
          "The backend confirms that the payment was returned.",
      };
    default:
      return {
        title: "Payment pending",
        description:
          "Payment is awaiting confirmation. Pawdigree will continue checking the backend.",
      };
  }
}

export default function SandboxPaymentPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { orderId: routeOrderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const isPaymentOptionsPage = location.pathname === "/customer/payment";
  const isSandboxPage =
    import.meta.env.DEV && location.pathname === "/sandbox-pay";

  const orderIdValue =
    routeOrderId ??
    searchParams.get("order_id") ??
    "";
  const orderId = Number(orderIdValue);
  const validOrderId =
    orderIdValue.trim() !== "" &&
    Number.isInteger(orderId) &&
    orderId > 0;
  const { refreshCart } = useCart();

  const [paymentMethods, setPaymentMethods] =
    useState<PaymentMethodsResponse | null>(null);
  const [methodsLoading, setMethodsLoading] = useState(isPaymentOptionsPage);
  const [methodsError, setMethodsError] = useState("");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [statusLoading, setStatusLoading] = useState(!isPaymentOptionsPage);
  const [statusError, setStatusError] = useState("");
  const [simulationError, setSimulationError] = useState("");
  const [simulationInProgress, setSimulationInProgress] = useState(false);
  const [paymentStarting, setPaymentStarting] = useState(false);
  const [paymentStartError, setPaymentStartError] = useState("");
  const paymentStartingRef = useRef(false);
  const simulationInProgressRef = useRef(false);
  const paidHandled = useRef(false);

  useEffect(() => {
    if (!isPaymentOptionsPage) return;

    let active = true;

    async function loadMethods() {
      if (!validOrderId) {
        setMethodsError("This payment link does not contain a valid order ID.");
        setMethodsLoading(false);
        return;
      }
      try {
        const result = await getPaymentMethods();
        if (active) setPaymentMethods(result);
      } catch (methodsLoadError) {
        if (active) {
          setMethodsError(
            methodsLoadError instanceof Error
              ? methodsLoadError.message
              : "Unable to load payment methods.",
          );
        }
      } finally {
        if (active) setMethodsLoading(false);
      }
    }

    void loadMethods();
    return () => {
      active = false;
    };
  }, [isPaymentOptionsPage, validOrderId]);

  const fetchVerifiedPayment = useCallback(async () => {
    if (!validOrderId) {
      throw new Error("This payment link does not contain a valid order ID.");
    }
    const result = await getPaymentStatus(orderId);
    if (result.order !== orderId) {
      throw new Error(
        "The payment status returned by the backend does not match this order.",
      );
    }
    return result;
  }, [orderId, validOrderId]);

  useEffect(() => {
    if (isPaymentOptionsPage) return;

    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pollCount = 0;
    paidHandled.current = false;

    async function checkPayment() {
      try {
        const result = await fetchVerifiedPayment();
        if (!active) return;
        setPayment(result);
        setStatusLoading(false);
        setStatusError("");

        if (result.status === "PAID" && !paidHandled.current) {
          paidHandled.current = true;
          let cartRefreshError: string | undefined;
          try {
            await refreshCart();
          } catch {
            cartRefreshError =
              "Payment was confirmed, but the cart could not refresh.";
          }
          if (active) {
            navigate(`/customer/receipt/${result.order}`, {
              replace: true,
              state: cartRefreshError ? { cartRefreshError } : undefined,
            });
          }
        }

        if (
          result.status === "PENDING" &&
          result.order_status === "PENDING_PAYMENT" &&
          pollCount < MAX_PENDING_POLLS
        ) {
          pollCount += 1;
          timer = setTimeout(checkPayment, PAYMENT_STATUS_INTERVAL_MS);
        }
      } catch (statusLoadError) {
        if (!active) return;
        setStatusLoading(false);
        setStatusError(
          statusLoadError instanceof Error
            ? statusLoadError.message
            : "Unable to verify payment status.",
        );
        pollCount += 1;
        if (pollCount < MAX_PENDING_POLLS) {
          timer = setTimeout(checkPayment, PAYMENT_STATUS_INTERVAL_MS);
        }
      }
    }

    void checkPayment();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [
    fetchVerifiedPayment,
    isPaymentOptionsPage,
    navigate,
    refreshCart,
  ]);

  async function handlePaymentStart(method: PaymentMethod) {
    if (
      !validOrderId ||
      !method.available ||
      paymentStartingRef.current
    ) {
      return;
    }

    paymentStartingRef.current = true;
    setPaymentStarting(true);
    setPaymentStartError("");

    try {
      const result = await startPayment(orderId, method.code);
      if (result.order !== orderId) {
        throw new Error(
          "The payment returned by the backend does not match this order.",
        );
      }
      if (!result.payment_url.trim()) {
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

      if (!result.gateway_reference.trim()) {
        throw new Error("The backend did not return a payment reference.");
      }

      if (paymentUrl.origin === window.location.origin) {
        navigate(`${paymentUrl.pathname}${paymentUrl.search}${paymentUrl.hash}`);
      } else {
        window.location.assign(paymentUrl.toString());
      }
    } catch (paymentLoadError) {
      if (paymentLoadError instanceof PaymentApiError) {
        setPaymentStartError(
          `Payment request failed (HTTP ${paymentLoadError.status}${paymentLoadError.code ? `, ${paymentLoadError.code}` : ""}): ${paymentLoadError.message}`,
        );
      } else {
        setPaymentStartError(
          paymentLoadError instanceof Error
            ? paymentLoadError.message
            : "Unable to start this payment.",
        );
      }
    } finally {
      paymentStartingRef.current = false;
      setPaymentStarting(false);
    }
  }

  async function handleSandboxSimulation() {
    const reference = payment?.gateway_reference.trim();
    if (
      !isSandboxPage ||
      !reference ||
      payment?.order !== orderId ||
      payment.status !== "PENDING" ||
      simulationInProgressRef.current
    ) {
      return;
    }

    simulationInProgressRef.current = true;
    setSimulationInProgress(true);
    setSimulationError("");

    try {
      const simulated = await simulateSandboxPayment(reference, "success");
      if (simulated.order !== orderId) {
        throw new Error(
          "The simulated payment returned by the backend does not match this order.",
        );
      }
      const refreshed = await fetchVerifiedPayment();
      setPayment(refreshed);
      setStatusError("");

      if (refreshed.status === "PAID" && !paidHandled.current) {
        paidHandled.current = true;
        let cartRefreshError: string | undefined;
        try {
          await refreshCart();
        } catch {
          cartRefreshError =
            "Payment was confirmed, but the cart could not refresh.";
        }
        navigate(`/customer/receipt/${refreshed.order}`, {
          replace: true,
          state: cartRefreshError ? { cartRefreshError } : undefined,
        });
      }
    } catch (simulationLoadError) {
      setSimulationError(
        simulationLoadError instanceof Error
          ? simulationLoadError.message
          : "Unable to submit the sandbox simulation.",
      );
    } finally {
      simulationInProgressRef.current = false;
      setSimulationInProgress(false);
    }
  }

  const currentPayment = payment?.order === orderId ? payment : null;
  const paymentOptions: PaymentMethod[] =
    paymentMethods?.methods.filter((method) =>
      SUPPORTED_PAYMENT_METHOD_CODES.has(method.code),
    ) ?? [];
  const status = currentPayment ? getStatusMessage(currentPayment) : null;
  const isPaid = currentPayment?.status === "PAID";
  const isPending =
    currentPayment?.status === "PENDING" &&
    currentPayment.order_status === "PENDING_PAYMENT";

  return (
    <div className="sandbox-payment-layout">
      <CustomerDashboardNav />
      <main className="sandbox-payment-main">
        <header className="sandbox-payment-heading">
          <div>
            <p className="sandbox-payment-eyebrow">PAWDIGREE PET STORE</p>
            <h1>
              {isPaymentOptionsPage ? "Payment Options" : "Payment Status"}
            </h1>
            <p>
              {isPaymentOptionsPage
                ? "Choose how you would like to pay."
                : "Payment confirmation is verified by Pawdigree's backend."}
            </p>
          </div>
          <PawPrint aria-hidden="true" />
        </header>

        <section className="sandbox-payment-card" aria-live="polite">
          {isPaymentOptionsPage && (
            <div className="sandbox-payment-options">
              <p className="sandbox-payment-order-reference">
                Order reference <strong>#{orderId}</strong>
              </p>

              {methodsLoading && (
                <div className="sandbox-payment-loading" role="status" aria-label="Loading payment options"><Clock3 size={30} aria-hidden="true" /><span className="skeleton-visually-hidden">Loading payment options...</span><SkeletonRows count={2} media="none" /></div>
              )}
              {!methodsLoading && methodsError && (
                <p className="sandbox-payment-error" role="alert">
                  {methodsError}
                </p>
              )}
              {!methodsLoading && !methodsError && paymentMethods && (
                <>
                  <div
                    className="sandbox-payment-methods"
                    aria-label="Available payment methods"
                  >
                    {paymentOptions.map((method) => (
                      <button
                        key={method.code}
                        type="button"
                        className={[
                          "sandbox-payment-method",
                          !method.available
                            ? "sandbox-payment-method--unavailable"
                            : "sandbox-payment-method--available",
                        ].filter(Boolean).join(" ")}
                        disabled={
                          paymentStarting || !validOrderId || !method.available
                        }
                        onClick={() => void handlePaymentStart(method)}
                      >
                        <span className="sandbox-payment-method-icon" aria-hidden="true">
                          {method.code === "card" ? (
                            <CreditCard size={28} />
                          ) : method.code === "airtel_money" ? (
                            <span className="sandbox-payment-brand sandbox-payment-brand--airtel">airtel</span>
                          ) : method.code === "mtn_momo" ? (
                            <span className="sandbox-payment-brand sandbox-payment-brand--mtn">MTN</span>
                          ) : (
                            <Smartphone size={28} />
                          )}
                        </span>
                        <span className="sandbox-payment-method-copy">
                          <strong>
                            {method.code === "card" ? "Credit Card" : method.label}
                          </strong>
                          <span>
                            {!method.available
                              ? "Currently unavailable"
                              : "Available"}
                          </span>
                        </span>
                        <span
                          className="sandbox-payment-method-status"
                          aria-hidden="true"
                        >
                          {method.available ? "Choose" : "Coming soon"}
                        </span>
                      </button>
                    ))}
                  </div>

                  {paymentMethods.powered_by && (
                    <p className="sandbox-payment-powered-by">
                      Powered by {paymentMethods.powered_by}
                    </p>
                  )}

                  {paymentStartError && (
                    <p className="sandbox-payment-error" role="alert">
                      {paymentStartError}
                    </p>
                  )}

                </>
              )}

              <div className="sandbox-payment-option-actions">
                <Link
                  className="sandbox-payment-back-link"
                  to="/customer/orders"
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  Back to My Orders
                </Link>
              </div>
            </div>
          )}

          {!isPaymentOptionsPage && statusLoading && (
            <div className="sandbox-payment-loading" role="status" aria-label="Verifying payment status"><Clock3 size={34} aria-hidden="true" /><span className="skeleton-visually-hidden">Verifying payment status...</span><SkeletonRows count={2} media="none" /></div>
          )}

          {!isPaymentOptionsPage &&
            !statusLoading &&
            statusError &&
            !currentPayment && (
              <div className="sandbox-payment-result sandbox-payment-failure">
                <XCircle size={48} aria-hidden="true" />
                <h2>Payment status unavailable</h2>
                <p role="alert">{statusError}</p>
                {validOrderId && (
                  <Link
                    className="sandbox-payment-primary-link"
                    to={`/customer/order-confirmation/${orderId}`}
                  >
                    Return to Order Review
                  </Link>
                )}
              </div>
            )}

          {!isPaymentOptionsPage &&
            !statusLoading &&
            currentPayment &&
            status && (
              <div
                className={`sandbox-payment-result ${
                  isPaid
                    ? "sandbox-payment-success"
                    : isPending
                      ? "sandbox-payment-waiting"
                      : "sandbox-payment-failure"
                }`}
              >
                {isPaid ? (
                  <CheckCircle size={48} aria-hidden="true" />
                ) : isPending ? (
                  <Clock3 size={48} aria-hidden="true" />
                ) : (
                  <XCircle size={48} aria-hidden="true" />
                )}
                <h2>{status.title}</h2>
                <p>{status.description}</p>

                <dl className="sandbox-payment-details">
                  <div>
                    <dt>Order reference</dt>
                    <dd>#{currentPayment.order}</dd>
                  </div>
                  <div>
                    <dt>Amount</dt>
                    <dd>
                      {formatAmount(
                        currentPayment.amount,
                        currentPayment.currency,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Payment status</dt>
                    <dd>{currentPayment.status}</dd>
                  </div>
                </dl>

                {currentPayment.status === "FAILED" && (
                  <Link
                    className="sandbox-payment-primary-link"
                    to="/customer/checkout"
                  >
                    Start Checkout Again
                  </Link>
                )}
                {currentPayment.status === "REFUND_REQUIRED" && (
                  <Link
                    className="sandbox-payment-primary-link"
                    to="/customer/orders"
                  >
                    View My Orders
                  </Link>
                )}
                {isPending && (
                  <>
                    {isSandboxPage &&
                      currentPayment.gateway_reference.trim() && (
                      <div className="sandbox-payment-actions">
                        <p>
                          Development-only sandbox simulation. No real payment
                          is made.
                        </p>
                        {simulationError && (
                          <p className="sandbox-payment-error" role="alert">
                            {simulationError}
                          </p>
                        )}
                        <button
                          type="button"
                          className="sandbox-payment-success-button"
                          disabled={simulationInProgress}
                          onClick={() => void handleSandboxSimulation()}
                        >
                          Confirm Payment
                        </button>
                      </div>
                    )}
                    <p className="sandbox-payment-disclaimer">
                      No receipt is available while payment is pending.
                    </p>
                  </>
                )}
              </div>
            )}
        </section>
      </main>
    </div>
  );
}
