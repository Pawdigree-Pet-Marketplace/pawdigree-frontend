import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CreditCard, PawPrint } from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import {
  deleteSavedPaymentPreference,
  getPaymentMethods,
  getSavedPaymentPreferences,
  savePaymentPreference,
  updateSavedPaymentPreference,
  PaymentApiError,
  type SavedPaymentPreference,
} from "../../services/payments/paymentApi";
import { startPaymentAndRedirect } from "../../services/payments/paymentStart";
import { validatePhoneForProvider } from "../../utils/paymentPhone";
import airtelMoneyLogo from "../../assets/images/airtel-money-uganda-logo-png.png";
import mtnMomoLogo from "../../assets/images/momo_mtnb.png";
import "./PaymentDetailsPage.css";
import "./SandboxPaymentPage.css";

type PaymentProvider = "airtel_money" | "mtn_momo" | "card";

const providerDetails: Record<
  PaymentProvider,
  { label: string; brandClass: string; brandText: string }
> = {
  airtel_money: {
    label: "Airtel Money",
    brandClass: "payment-details-brand--airtel",
    brandText: "airtel",
  },
  mtn_momo: {
    label: "MTN Mobile Money",
    brandClass: "payment-details-brand--mtn",
    brandText: "MTN",
  },
  card: {
    label: "Credit Card",
    brandClass: "",
    brandText: "Card",
  },
};

export default function PaymentDetailsPage() {
  const navigate = useNavigate();
  const { orderId: routeOrderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const providerParam = searchParams.get("provider") ?? "";
  const provider =
    providerParam === "airtel_money" ||
    providerParam === "mtn_momo" ||
    providerParam === "card"
      ? (providerParam as PaymentProvider)
      : null;
  const orderIdValue = routeOrderId ?? searchParams.get("order_id") ?? "";
  const orderId = Number(orderIdValue);
  const validOrderId =
    orderIdValue.trim() !== "" &&
    Number.isInteger(orderId) &&
    orderId > 0;

  const [loadError, setLoadError] = useState("");
  const [providerLabel, setProviderLabel] = useState(
    provider ? providerDetails[provider].label : "",
  );
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [step, setStep] = useState<"phone" | "pin">("phone");
  const [pinCode, setPinCode] = useState("");
  const [pinError, setPinError] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const [startError, setStartError] = useState("");
  const [savingPreference, setSavingPreference] = useState(false);
  const [savedPreferences, setSavedPreferences] =
    useState<SavedPaymentPreference[]>([]);
  const [saveDetails, setSaveDetails] = useState(false);

  // Card state
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [detailsError, setDetailsError] = useState("");
  const [paymentStarting, setPaymentStarting] = useState(false);

  const authorizingRef = useRef(false);
  const paymentStartingRef = useRef(false);
  const phoneDirtyRef = useRef(false);

  useEffect(() => {
    if (!provider || !validOrderId) return;
    const currentProvider = provider;

    let active = true;

    async function load() {
      setLoadError("");
      try {
        const methods = await getPaymentMethods();
        const method = methods.methods.find(
          (m) => m.code === currentProvider,
        );
        if (!active) return;
        if (!method || !method.available) {
          setLoadError(
            "This payment method is currently unavailable. Please choose another payment method.",
          );
          return;
        }
        setProviderLabel(
          method.label || providerDetails[currentProvider].label,
        );
      } catch (loadError_) {
        if (active) {
          setLoadError(
            loadError_ instanceof Error
              ? loadError_.message
              : "Unable to load payment options.",
          );
          return;
        }
      }

      if (currentProvider !== "card") {
        try {
          const saved = await getSavedPaymentPreferences();
          if (!active) return;
          setSavedPreferences(saved);
          const matching = saved.find((p) => p.provider === currentProvider);
          if (matching && !phoneDirtyRef.current) {
            setPhone(matching.phone_number);
          }
        } catch {
          if (active) setSavedPreferences([]);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [provider, validOrderId]);

  const phoneValid = provider && provider !== "card"
    ? validatePhoneForProvider(phone, provider).valid
    : false;

  const pinValid = (() => {
    const pin = pinCode.trim();
    if (!/^\d+$/.test(pin)) return false;
    if (provider === "airtel_money") return pin.length === 4;
    return pin.length >= 4 && pin.length <= 5;
  })();

  function validateCardDetails() {
    if (!cardName.trim()) return "Enter the name on the card.";

    const digits = cardNumber.replace(/\s/g, "");
    if (digits.length < 13 || digits.length > 19) {
      return "Enter a valid card number.";
    }

    const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(cardExpiry);
    if (!match) return "Enter the expiry date as MM/YY.";

    const firstOfNextMonth = new Date(
      2000 + Number(match[2]),
      Number(match[1]),
      1,
    );
    if (firstOfNextMonth <= new Date()) return "This card has expired.";

    if (!/^\d{3,4}$/.test(cardCvv)) {
      return "Enter the 3 or 4 digit security code.";
    }

    return "";
  }

  async function handleCardSubmit() {
    if (provider !== "card" || paymentStartingRef.current) return;

    const message = validateCardDetails();
    if (message) {
      setDetailsError(message);
      return;
    }

    setDetailsError("");
    setStartError("");
    paymentStartingRef.current = true;
    setPaymentStarting(true);

    try {
      await startPaymentAndRedirect(orderId, "card", (path) =>
        navigate(path),
      );
    } catch (paymentLoadError) {
      if (paymentLoadError instanceof PaymentApiError) {
        setStartError(
          `Payment request failed (HTTP ${paymentLoadError.status}${paymentLoadError.code ? `, ${paymentLoadError.code}` : ""}): ${paymentLoadError.message}`,
        );
      } else {
        setStartError(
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

  async function handlePhoneSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!provider || provider === "card" || savingPreference) return;

    const result = validatePhoneForProvider(phone, provider);
    if (!result.valid || !result.normalized) {
      setPhoneError(result.error ?? "Enter a valid mobile money number.");
      return;
    }

    setPhoneError("");
    if (saveDetails) {
      setSavingPreference(true);
      const existingId =
        savedPreferences.find((p) => p.provider === provider)?.id ?? null;
      try {
        if (existingId) {
          await updateSavedPaymentPreference(
            existingId,
            provider,
            result.normalized,
          );
        } else {
          await savePaymentPreference(provider, result.normalized);
        }
      } catch {
        setPhoneError(
          "Could not save your payment details. You can still continue to pay.",
        );
      } finally {
        setSavingPreference(false);
      }
    }

    setStep("pin");
    setPinCode("");
    setPinError("");
    setStartError("");
  }

  async function handleAuthorize() {
    if (!provider || provider === "card" || authorizingRef.current) return;

    const pin = pinCode.trim();
    if (!/^\d+$/.test(pin)) {
      setPinError("Enter a numeric PIN only.");
      return;
    }
    if (provider === "airtel_money") {
      if (pin.length !== 4) {
        setPinError("Airtel Money PIN must be exactly 4 digits.");
        return;
      }
    } else if (pin.length < 4 || pin.length > 5) {
      setPinError("MTN Mobile Money PIN must be 4 or 5 digits.");
      return;
    }

    setPinError("");
    setStartError("");
    authorizingRef.current = true;
    setAuthorizing(true);

    try {
      await startPaymentAndRedirect(orderId, provider, (path) =>
        navigate(path),
      );
    } catch (authorizeError) {
      if (authorizeError instanceof PaymentApiError) {
        setStartError(
          `Payment request failed (HTTP ${authorizeError.status}${authorizeError.code ? `, ${authorizeError.code}` : ""}): ${authorizeError.message}`,
        );
      } else {
        setStartError(
          authorizeError instanceof Error
            ? authorizeError.message
            : "Unable to start this payment.",
        );
      }
      setPinCode("");
    } finally {
      authorizingRef.current = false;
      setAuthorizing(false);
    }
  }

  function handleBackToPhone() {
    setStep("phone");
    setPinCode("");
    setPinError("");
    setStartError("");
  }

  const invalidLink = !provider || !validOrderId;
  const details = provider ? providerDetails[provider] : null;

  const cardValid = Boolean(
    cardName.trim() &&
      cardNumber.replace(/\s/g, "").length >= 13 &&
      cardExpiry &&
      cardCvv,
  );

  return (
    <div className="payment-details-layout">
      <CustomerDashboardNav />
      <main className="payment-details-main">
        <header className="payment-details-heading">
          <div>
            <p className="payment-details-eyebrow">PAWDIGREE PET STORE</p>
            <h1>Payment Details</h1>
            <p>
              {provider === "card"
                ? "Enter your credit card details to complete payment."
                : "Enter your mobile money details to continue."}
            </p>
          </div>
          <PawPrint aria-hidden="true" />
        </header>

        <section className="payment-details-card">
          <p className="payment-details-order-reference">
            Order reference{" "}
            {validOrderId ? <strong>#{orderId}</strong> : <strong>—</strong>}
          </p>

          {invalidLink && (
            <>
              <p className="payment-details-error" role="alert">
                This payment link does not contain a valid order and payment
                method.
              </p>
              {validOrderId && (
                <Link
                  className="payment-details-secondary-link"
                  to={`/customer/payment?order_id=${orderId}`}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Back to Payment Options
                </Link>
              )}
            </>
          )}

          {!invalidLink && loadError && (
            <>
              <p className="payment-details-error" role="alert">
                {loadError}
              </p>
              <Link
                className="payment-details-secondary-link"
                to={`/customer/payment?order_id=${orderId}`}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back to Payment Options
              </Link>
            </>
          )}

          {!invalidLink && !loadError && provider && details && (
            <>
              <div
                className={`payment-details-provider-banner ${
                  provider === "airtel_money"
                    ? "payment-details-provider-banner--airtel"
                    : provider === "mtn_momo"
                    ? "payment-details-provider-banner--mtn"
                    : ""
                }`}
              >
                {provider === "card" ? (
                  <span className="sandbox-payment-provider-icon" aria-hidden="true">
                    <CreditCard size={24} />
                  </span>
                ) : (
                    <>
                      {provider === "airtel_money" && (
                        <img src={airtelMoneyLogo} alt="Airtel Money" className="payment-details-provider-logo" />
                      )}
                      {provider === "mtn_momo" && (
                        <img src={mtnMomoLogo} alt="MTN MoMo" className="payment-details-provider-logo" />
                      )}
                    </>
                )}
                <div>
                  <h2>
                    {provider === "card"
                      ? "Card details"
                      : step === "phone"
                      ? `${providerLabel} number`
                      : `Authorize ${providerLabel}`}
                  </h2>
                  <p>
                    {provider === "card"
                      ? "Enter your card details below."
                      : `Provider: ${providerLabel}`}
                  </p>
                </div>
              </div>

              {provider === "card" ? (
                <form
                  className="sandbox-payment-details-form"
                  noValidate
                  autoComplete="off"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleCardSubmit();
                  }}
                >
                  <div className="sandbox-payment-field">
                    <label htmlFor="sandbox-payment-card-name">
                      Name on card
                    </label>
                    <input
                      id="sandbox-payment-card-name"
                      className="sandbox-payment-text-input"
                      type="text"
                      placeholder="Name on card"
                      autoComplete="cc-name"
                      maxLength={100}
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                    />
                  </div>
                  <div className="sandbox-payment-field">
                    <label htmlFor="sandbox-payment-card-number">
                      Card number
                    </label>
                    <input
                      id="sandbox-payment-card-number"
                      className="sandbox-payment-text-input"
                      type="text"
                      inputMode="numeric"
                      placeholder="1234 5678 9012 3456"
                      autoComplete="cc-number"
                      value={cardNumber}
                      onChange={(e) =>
                        setCardNumber(
                          e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 19)
                            .replace(/(.{4})/g, "$1 ")
                            .trim(),
                        )
                      }
                    />
                  </div>
                  <div className="sandbox-payment-card-row">
                    <div className="sandbox-payment-field">
                      <label htmlFor="sandbox-payment-card-expiry">
                        Expiry date
                      </label>
                      <input
                        id="sandbox-payment-card-expiry"
                        className="sandbox-payment-text-input"
                        type="text"
                        inputMode="numeric"
                        placeholder="MM/YY"
                        autoComplete="cc-exp"
                        value={cardExpiry}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setCardExpiry(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                        }}
                      />
                    </div>
                    <div className="sandbox-payment-field">
                      <label htmlFor="sandbox-payment-card-cvv">
                        Security code
                      </label>
                      <input
                        id="sandbox-payment-card-cvv"
                        className="sandbox-payment-text-input"
                        type="password"
                        inputMode="numeric"
                        placeholder="CVV"
                        maxLength={4}
                        autoComplete="cc-csc"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                      />
                    </div>
                  </div>

                  {detailsError && (
                    <p className="sandbox-payment-error" role="alert">
                      {detailsError}
                    </p>
                  )}
                  {startError && (
                    <p className="sandbox-payment-error" role="alert">
                      {startError}
                    </p>
                  )}

                  <div className="payment-details-action-row">
                    <Link
                      className="payment-details-secondary-button"
                      to={`/customer/payment?order_id=${orderId}`}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      Back to Payment Options
                    </Link>
                    <button
                      type="submit"
                      className="sandbox-payment-primary-button"
                      disabled={paymentStarting || !cardValid}
                    >
                      {paymentStarting ? "Processing..." : "Continue to pay"}
                    </button>
                  </div>
                  <p className="sandbox-payment-demo-note">
                    Demo payment form. Do not enter real card details. These fields
                    are not submitted to the payment gateway.
                  </p>
                </form>
              ) : step === "phone" ? (
                <form
                  className="payment-details-form"
                  noValidate
                  autoComplete="off"
                  onSubmit={(event) => void handlePhoneSubmit(event)}
                >
                  <div className="payment-details-field">
                    <label htmlFor="payment-details-phone">
                      Mobile money number
                    </label>
                    <input
                      id="payment-details-phone"
                      className="payment-details-text-input"
                      type="tel"
                      inputMode="numeric"
                      placeholder="07XX XXX XXX"
                      autoComplete="off"
                      maxLength={16}
                      aria-invalid={Boolean(phoneError)}
                      value={phone}
                      onChange={(e) => {
                        phoneDirtyRef.current = true;
                        const value = e.target.value.replace(/[^\d+]/g, "");
                        setPhone(value);
                        const result = validatePhoneForProvider(value, provider);
                        setPhoneError(
                          result.valid ? "" : (result.error ?? ""),
                        );
                      }}
                    />
                  </div>

                  <div className="payment-details-save-preference">
                    <label className="payment-details-save-label">
                      <input
                        type="checkbox"
                        checked={saveDetails}
                        onChange={(e) => setSaveDetails(e.target.checked)}
                      />
                      Save my payment details for future purchases.
                    </label>
                    <p className="payment-details-save-hint">
                      Your selected payment method and phone number will be
                      remembered for your next purchase. You can update or
                      remove these details at any time. Your PIN is never
                      saved.
                    </p>
                    {savedPreferences.length > 0 && (
                      <button
                        type="button"
                        className="payment-details-remove-saved"
                        onClick={async () => {
                          const saved = savedPreferences[0];
                          try {
                            await deleteSavedPaymentPreference(saved.id);
                            setSavedPreferences([]);
                            setPhone("");
                            setSaveDetails(false);
                            setPhoneError("");
                          } catch {
                            setPhoneError(
                              "Could not remove your saved payment details. Please try again.",
                            );
                          }
                        }}
                      >
                        Remove saved payment details
                      </button>
                    )}
                  </div>

                  {phoneError && (
                    <p className="payment-details-error" role="alert">
                      {phoneError}
                    </p>
                  )}

                  <div className="payment-details-action-row">
                    <Link
                      className="payment-details-secondary-button"
                      to={`/customer/payment?order_id=${orderId}`}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      Back to Payment Options
                    </Link>
                    <button
                      type="submit"
                      className="payment-details-primary-button"
                      disabled={!phoneValid || savingPreference}
                    >
                      {savingPreference ? "Processing..." : "Continue to pay"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="payment-details-pin-step">
                  <p className="payment-details-pin-phone">Phone: {phone}</p>
                  <p className="payment-details-disclaimer">
                    Sandbox/demo authorization only. This PIN is not sent to
                    Pawdigree or to any payment provider.
                  </p>
                  <div className="payment-details-field">
                    <label htmlFor="payment-details-pin">
                      Mobile money PIN
                    </label>
                    <input
                      id="payment-details-pin"
                      className="payment-details-text-input"
                      type="password"
                      inputMode="numeric"
                      placeholder="Enter PIN"
                      autoComplete="off"
                      autoFocus
                      maxLength={5}
                      aria-invalid={Boolean(pinError)}
                      value={pinCode}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "");
                        setPinCode(value);
                        const pin = value.trim();
                        if (!/^\d+$/.test(pin)) {
                          setPinError("Enter a numeric PIN only.");
                        } else if (provider === "airtel_money") {
                          setPinError(
                            pin.length !== 4
                              ? "Airtel Money PIN must be exactly 4 digits."
                              : "",
                          );
                        } else {
                          setPinError(
                            pin.length < 4 || pin.length > 5
                              ? "MTN Mobile Money PIN must be 4 or 5 digits."
                              : "",
                          );
                        }
                      }}
                    />
                  </div>
                  {pinError && (
                    <p className="payment-details-error" role="alert">
                      {pinError}
                    </p>
                  )}
                  {startError && (
                    <p className="payment-details-error" role="alert">
                      {startError}
                    </p>
                  )}
                  <div className="payment-details-action-row">
                    <button
                      type="button"
                      className="payment-details-secondary-button"
                      disabled={authorizing}
                      onClick={handleBackToPhone}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      Back
                    </button>
                    <button
                      type="button"
                      className="payment-details-primary-button"
                      disabled={!pinValid || authorizing}
                      onClick={() => void handleAuthorize()}
                    >
                      {authorizing ? "Authorizing..." : "Authorize Payment"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}