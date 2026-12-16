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
  type Payment,
  type PaymentMethod,
  type PaymentMethodsResponse,
} from "../../services/payments/paymentApi";
import airtelMoneyLogo from "../../assets/images/airtel-money-uganda-logo-png.png";
import mtnMomoLogo from "../../assets/images/momo_mtnb.png";
import SandboxBookingPayment from "./SandboxBookingPayment";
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
        description: "The backend confirms that the payment was returned.",
      };
    default:
      return {
        title: "Payment pending",
        description:
          "Payment is awaiting confirmation. Pawdigree will continue checking the backend.",
      };
  }
}

type SandboxCreditCardVariant = "normal" | "failed";

function SandboxCreditCard({
  variant,
  compact = false,
}: {
  variant: SandboxCreditCardVariant;
  compact?: boolean;
}) {
  const isFailed = variant === "failed";
  return (
    <span
      className={`sandbox-credit-card sandbox-credit-card--${variant}${compact ? " sandbox-credit-card--compact" : ""}`}
      aria-label={
        isFailed
          ? "Declined-payment sandbox test card: 4000 0000 0000 1018, expiry 07/28, CVV 123"
          : "Sandbox test card: 4761 7390 0101 0010, expiry 07/28, CVV 123"
      }
    >
      <span
        className="sandbox-credit-card__circle sandbox-credit-card__circle--one"
        aria-hidden="true"
      />
      <span
        className="sandbox-credit-card__circle sandbox-credit-card__circle--two"
        aria-hidden="true"
      />
      <span
        className="sandbox-credit-card__circle sandbox-credit-card__circle--three"
        aria-hidden="true"
      />
      <span className="sandbox-credit-card__top-row">
        <span className="sandbox-credit-card__chip" aria-hidden="true" />
        <span className="sandbox-credit-card__brand">VISA</span>
      </span>
      <span className="sandbox-credit-card__number">
        {isFailed ? "4000 0000 0000 1018" : "4761 7390 0101 0010"}
      </span>
      <span className="sandbox-credit-card__details">
        <span>
          <small>EXPIRY</small>
          <strong>07/28</strong>
        </span>
        <span>
          <small>CVV</small>
          <strong>123</strong>
        </span>
      </span>
    </span>
  );
}

function SandboxFailedPaymentCard() {
  return (
    <div className="sandbox-failed-payment-demo">
      <div className="sandbox-failed-payment-demo__heading">
        <h3>Card failure</h3>
        <span className="sandbox-failed-payment-demo__status">Declined</span>
      </div>
      <p>The payment is declined, so you can test your error handling.</p>
      <SandboxCreditCard variant="failed" />
    </div>
  );
}

function SandboxOrderPayment() {
  const location = useLocation();
  const navigate = useNavigate();
  const { orderId: routeOrderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const isPaymentOptionsPage = location.pathname === "/customer/payment";
  const isSandboxPage =
    import.meta.env.DEV && location.pathname === "/sandbox-pay";

  const orderIdValue = routeOrderId ?? searchParams.get("order_id") ?? "";
  const orderId = Number(orderIdValue);
  const validOrderId =
    orderIdValue.trim() !== "" && Number.isInteger(orderId) && orderId > 0;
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
  }, [fetchVerifiedPayment, isPaymentOptionsPage, navigate, refreshCart]);

  function handleMethodChoose(method: PaymentMethod) {
    if (!method.available) return;
    navigate(`/customer/payment/details/${orderId}?provider=${method.code}`);
  }

  async function handleSandboxSimulation(result: "success" | "failed") {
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
      const simulated = await simulateSandboxPayment(reference, result);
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
                <div
                  className="sandbox-payment-loading"
                  role="status"
                  aria-label="Loading payment options"
                >
                  <Clock3 size={30} aria-hidden="true" />
                  <span className="skeleton-visually-hidden">
                    Loading payment options...
                  </span>
                  <SkeletonRows count={2} media="none" />
                </div>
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
                          method.code === "card"
                            ? "sandbox-payment-method--card"
                            : null,
                          !method.available
                            ? "sandbox-payment-method--unavailable"
                            : "sandbox-payment-method--available",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        disabled={!validOrderId || !method.available}
                        onClick={() => handleMethodChoose(method)}
                      >
                        <span
                          className="sandbox-payment-method-panel"
                          aria-hidden="true"
                        >
                          {method.code === "card" ? (
                            <SandboxCreditCard variant="normal" compact />
                          ) : method.code === "airtel_money" ? (
                            <span className="sandbox-payment-brand-panel sandbox-payment-brand-panel--airtel">
                              <span className="sandbox-payment-brand-panel__circle sandbox-payment-brand-panel__circle--one" />
                              <span className="sandbox-payment-brand-panel__circle sandbox-payment-brand-panel__circle--two" />
                              <img
                                src={airtelMoneyLogo}
                                alt="Airtel Money"
                                className="sandbox-payment-brand-panel__logo sandbox-payment-brand-panel__logo--airtel"
                              />
                              <span className="sandbox-payment-brand-panel__label">
                                Airtel Money
                              </span>
                            </span>
                          ) : method.code === "mtn_momo" ? (
                            <span className="sandbox-payment-brand-panel sandbox-payment-brand-panel--mtn">
                              <span className="sandbox-payment-brand-panel__circle sandbox-payment-brand-panel__circle--one" />
                              <span className="sandbox-payment-brand-panel__circle sandbox-payment-brand-panel__circle--two" />
                              <img
                                src={mtnMomoLogo}
                                alt="MTN MoMo"
                                className="sandbox-payment-brand-panel__logo sandbox-payment-brand-panel__logo--mtn"
                              />
                              <span className="sandbox-payment-brand-panel__label">
                                MTN MoMo
                              </span>
                            </span>
                          ) : (
                            <span className="sandbox-payment-method-icon">
                              <Smartphone size={28} />
                            </span>
                          )}
                        </span>
                        <span className="sandbox-payment-method-copy">
                          <strong>
                            {method.code === "card"
                              ? "Credit Card"
                              : method.label}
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
            <div
              className="sandbox-payment-loading"
              role="status"
              aria-label="Verifying payment status"
            >
              <Clock3 size={34} aria-hidden="true" />
              <span className="skeleton-visually-hidden">
                Verifying payment status...
              </span>
              <SkeletonRows count={2} media="none" />
            </div>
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

                {currentPayment.status === "FAILED" && isSandboxPage && (
                  <SandboxFailedPaymentCard />
                )}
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
                          <div className="sandbox-test-cards">
                            <SandboxCreditCard variant="normal" />
                            <SandboxFailedPaymentCard />
                          </div>
                          {simulationError && (
                            <p className="sandbox-payment-error" role="alert">
                              {simulationError}
                            </p>
                          )}
                          <div className="sandbox-payment-action-buttons">
                            <button
                              type="button"
                              className="sandbox-payment-success-button"
                              disabled={simulationInProgress}
                              onClick={() =>
                                void handleSandboxSimulation("success")
                              }
                            >
                              Confirm Payment
                            </button>
                            <button
                              type="button"
                              className="sandbox-payment-failed-button"
                              disabled={simulationInProgress}
                              onClick={() =>
                                void handleSandboxSimulation("failed")
                              }
                            >
                              Simulate Failed Payment
                            </button>
                          </div>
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

// A booking payment arrives with ?booking_id=...&reference=...; orders keep
// their own page above.
export default function SandboxPaymentPage() {
  const [searchParams] = useSearchParams();
  const bookingId = searchParams.get("booking_id");
  if (bookingId) {
    return (
      <SandboxBookingPayment
        bookingId={bookingId}
        reference={searchParams.get("reference") ?? ""}
      />
    );
  }
  return <SandboxOrderPayment />;
}
