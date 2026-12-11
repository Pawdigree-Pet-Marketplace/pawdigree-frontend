import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, PawPrint } from "lucide-react";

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
import "./PaymentDetailsPage.css";

type MobileMoneyProvider = "airtel_money" | "mtn_momo";

const providerDetails: Record<
  MobileMoneyProvider,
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
};

export default function PaymentDetailsPage() {
  const navigate = useNavigate();
  const { orderId: routeOrderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const providerParam = searchParams.get("provider") ?? "";
  const provider =
    providerParam === "airtel_money" || providerParam === "mtn_momo"
      ? (providerParam as MobileMoneyProvider)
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
  const authorizingRef = useRef(false);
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

    void load();
    return () => {
      active = false;
    };
  }, [provider, validOrderId]);

  const phoneValid = provider
    ? validatePhoneForProvider(phone, provider).valid
    : false;

  const pinValid = (() => {
    const pin = pinCode.trim();
    if (!/^\d+$/.test(pin)) return false;
    if (provider === "airtel_money") return pin.length === 4;
    return pin.length >= 4 && pin.length <= 5;
  })();

  async function handlePhoneSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!provider || savingPreference) return;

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
    if (!provider || authorizingRef.current) return;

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

  return (
    <div className="payment-details-layout">
      <CustomerDashboardNav />
      <main className="payment-details-main">
        <header className="payment-details-heading">
          <div>
            <p className="payment-details-eyebrow">PAWDIGREE PET STORE</p>
            <h1>Payment Details</h1>
            <p>Enter your mobile money details to continue.</p>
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
                className={`payment-details-provider-banner payment-details-provider-banner--${provider === "airtel_money" ? "airtel" : "mtn"}`}
              >
                <span
                  className={`payment-details-brand ${details.brandClass}`}
                  aria-hidden="true"
                >
                  {details.brandText}
                </span>
                <div>
                  <h2>
                    {step === "phone"
                      ? `${providerLabel} number`
                      : `Authorize ${providerLabel}`}
                  </h2>
                  <p>
                    Provider: {providerLabel}
                  </p>
                </div>
              </div>

              {step === "phone" ? (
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
