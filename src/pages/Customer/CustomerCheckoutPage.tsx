import { useEffect, useRef, useState, type FormEvent } from "react";
import SkeletonRows from "../../components/common/SkeletonRows";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  MapPin,
  PawPrint,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

import CustomerDashboardNav from "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav";
import { useCart, type CartItem } from "../../context/CartContext";
import { customerAuthenticatedFetch } from "../../services/customerAuthenticatedFetch";
import { createCheckoutOrder } from "../../services/orders/orderApi";

import "./CustomerCheckoutPage.css";

type DeliveryFormData = {
  fullName: string;
  phone: string;
  district: string;
  city: string;
  address: string;
  instructions: string;
};

type DeliveryField = keyof DeliveryFormData;

type CustomerProfileResponse = {
  first_name: string;
  last_name: string;
  phone: string;
  delivery_address: string;
  delivery_city_district: string;
  delivery_instructions: string;
};

const requiredFields: DeliveryField[] = [
  "fullName",
  "phone",
  "district",
  "city",
  "address",
];

function deliveryFormFromLocationState(value: unknown): DeliveryFormData {
  const emptyForm: DeliveryFormData = {
    fullName: "",
    phone: "",
    district: "",
    city: "",
    address: "",
    instructions: "",
  };
  if (!value || typeof value !== "object" || !("deliveryInformation" in value)) {
    return emptyForm;
  }

  const information = value.deliveryInformation;
  if (!information || typeof information !== "object") return emptyForm;

  const fields = information as Record<string, unknown>;
  const cityDistrict =
    typeof fields.shipping_city_district === "string"
      ? fields.shipping_city_district
      : "";
  const [district = "", ...cityParts] = cityDistrict.split(",");

  return {
    fullName:
      typeof fields.shipping_name === "string" ? fields.shipping_name : "",
    phone:
      typeof fields.shipping_phone === "string" ? fields.shipping_phone : "",
    district: district.trim(),
    city: cityParts.join(",").trim(),
    address:
      typeof fields.shipping_address === "string"
        ? fields.shipping_address
        : "",
    instructions: typeof fields.notes === "string" ? fields.notes : "",
  };
}

export default function CustomerCheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    cartItems,
    cartCount,
    cartTotal,
    hasUnavailableItems,
    loading,
    error: cartError,
  } = useCart();

  const petItems = cartItems.filter((item) => item.item_type === "pet");
  const merchandiseItems = cartItems.filter(
    (item) => item.item_type !== "pet"
  );

  const [formData, setFormData] = useState<DeliveryFormData>(() =>
    deliveryFormFromLocationState(location.state),
  );
  const [profileLoadMessage, setProfileLoadMessage] = useState("");
  const touchedFields = useRef(new Set<DeliveryField>());
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<DeliveryField, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submissionInProgress = useRef(false);

  useEffect(() => {
    let active = true;

    async function prefillFromProfile() {
      try {
        const response = await customerAuthenticatedFetch(
          "/api/auth/profile/",
        );
        if (!response.ok) {
          throw new Error("Saved profile details could not be loaded.");
        }

        const data: unknown = await response.json();
        if (
          !data ||
          typeof data !== "object" ||
          !("first_name" in data) ||
          !("last_name" in data) ||
          !("phone" in data) ||
          !("delivery_address" in data) ||
          !("delivery_city_district" in data) ||
          !("delivery_instructions" in data) ||
          typeof data.first_name !== "string" ||
          typeof data.last_name !== "string" ||
          typeof data.phone !== "string" ||
          typeof data.delivery_address !== "string" ||
          typeof data.delivery_city_district !== "string" ||
          typeof data.delivery_instructions !== "string"
        ) {
          throw new Error("The saved profile response was invalid.");
        }

        const profile = data as CustomerProfileResponse;
        const fullName = `${profile.first_name} ${profile.last_name}`.trim();
        const [savedDistrict = "", ...savedCityParts] =
          profile.delivery_city_district.split(",");
        const savedCity = savedCityParts.join(",").trim();
        const savedDistrictValue = savedDistrict.trim();

        if (active) {
          setFormData((previous) => ({
            ...previous,
            fullName:
              !touchedFields.current.has("fullName") &&
              !previous.fullName.trim() &&
              fullName
                ? fullName
                : previous.fullName,
            phone:
              !touchedFields.current.has("phone") &&
              !previous.phone.trim() &&
              profile.phone.trim()
                ? profile.phone
                : previous.phone,
            address:
              !touchedFields.current.has("address") &&
              !previous.address.trim() &&
              profile.delivery_address.trim()
                ? profile.delivery_address
                : previous.address,
            district:
              !touchedFields.current.has("district") &&
              !previous.district.trim() &&
              savedDistrictValue
                ? savedDistrictValue
                : previous.district,
            city:
              !touchedFields.current.has("city") &&
              !previous.city.trim() &&
              savedCity
                ? savedCity
                : previous.city,
            instructions:
              !touchedFields.current.has("instructions") &&
              !previous.instructions.trim() &&
              profile.delivery_instructions.trim()
                ? profile.delivery_instructions
                : previous.instructions,
          }));
        }
      } catch {
        if (active) {
          setProfileLoadMessage(
            "Saved name and phone could not be loaded. You can enter your delivery details below.",
          );
        }
      }
    }

    void prefillFromProfile();

    return () => {
      active = false;
    };
  }, []);

  const formatPrice = (price: string | number) =>
    `UGX ${Number(price).toLocaleString("en-UG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatSubtotal = (items: CartItem[]) =>
    formatPrice(
      items.reduce((total, item) => total + Number(item.line_total), 0)
    );

  function updateField(field: DeliveryField, value: string) {
    touchedFields.current.add(field);
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (fieldErrors[field]) {
      setFieldErrors((previous) => ({
        ...previous,
        [field]: undefined,
      }));
    }

    if (formError) setFormError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submissionInProgress.current) return;

    const nextErrors: Partial<Record<DeliveryField, string>> = {};
    for (const field of requiredFields) {
      if (!formData[field].trim()) {
        nextErrors[field] = "This field is required.";
      }
    }
    setFieldErrors(nextErrors);
    setFormError("");

    const firstInvalidField = requiredFields.find(
      (field) => nextErrors[field]
    );
    if (firstInvalidField) {
      document.getElementById(`checkout-${firstInvalidField}`)?.focus();
      return;
    }

    if (hasUnavailableItems) {
      setFormError(
        "Your cart contains unavailable items. Review your cart before continuing."
      );
      return;
    }

    const deliveryInformation = {
      shipping_name: formData.fullName.trim(),
      shipping_phone: formData.phone.trim(),
      shipping_city_district: `${formData.district.trim()}, ${formData.city.trim()}`,
      shipping_address: formData.address.trim(),
      notes: formData.instructions.trim(),
      district: formData.district.trim(),
      city: formData.city.trim(),
    };

    submissionInProgress.current = true;
    setIsSubmitting(true);

    try {
      const order = await createCheckoutOrder({
        shipping_name: deliveryInformation.shipping_name,
        shipping_phone: deliveryInformation.shipping_phone,
        shipping_city_district: deliveryInformation.shipping_city_district,
        shipping_address: deliveryInformation.shipping_address,
        notes: deliveryInformation.notes,
      });

      navigate(`/customer/payment?order_id=${order.id}`);
    } catch (error) {
      submissionInProgress.current = false;
      setIsSubmitting(false);
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to create your order. Please try again.",
      );
    }
  }

  return (
    <div className="customer-checkout-layout">
      <CustomerDashboardNav />

      <main className="customer-checkout-main">
        <header className="customer-checkout-heading">
          <div className="customer-checkout-heading-content">
            <p className="customer-checkout-eyebrow">PAWDIGREE PET STORE</p>
            <h1>Checkout</h1>
            <p>
              Almost there! Confirm your delivery information and review your
              order.
            </p>
          </div>
          <div className="customer-checkout-decoration" aria-hidden="true">
            <Sparkles className="checkout-sparkle" />
            <PawPrint className="checkout-paw" />
          </div>
        </header>

        {cartError && (
          <div className="customer-checkout-error" role="alert">
            Cart synchronization had a problem. Please review your cart before
            continuing. {cartError}
            <Link to="/customer/cart">Review Cart</Link>
          </div>
        )}

        {loading ? (
          <section className="customer-checkout-loading" role="status" aria-label="Loading your cart"><span className="skeleton-visually-hidden">Loading your cart...</span><SkeletonRows count={3} /></section>
        ) : cartItems.length === 0 ? (
          <section className="customer-checkout-message">
            <ShoppingBag size={42} aria-hidden="true" />
            <h2>Your cart is empty</h2>
            <p>Add items to your cart before checking out.</p>
            <Link to="/customer/cart" className="customer-checkout-back-link">
              <ArrowLeft size={16} />
              Back to Cart
            </Link>
          </section>
        ) : (
          <div className="customer-checkout-content">
            <section className="customer-checkout-form-section">
              <div className="customer-checkout-section-heading">
                <MapPin size={21} aria-hidden="true" />
                <div>
                  <h2>Delivery Information</h2>
                  <p>Where should we deliver your order?</p>
                </div>
              </div>

              {profileLoadMessage && (
                <p className="customer-checkout-profile-note" role="status">
                  {profileLoadMessage}
                </p>
              )}

              {hasUnavailableItems && (
                <div className="customer-checkout-error" role="alert">
                  Your cart contains unavailable items. Review your cart
                  before continuing.
                  <Link to="/customer/cart">Review Cart</Link>
                </div>
              )}

              {formError && (
                <div className="customer-checkout-error" role="alert">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="customer-checkout-form-grid">
                  <div className="customer-checkout-field">
                    <label htmlFor="checkout-fullName">
                      Full Name <span>*</span>
                    </label>
                    <input
                      id="checkout-fullName"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      maxLength={150}
                      required
                      value={formData.fullName}
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      aria-describedby={
                        fieldErrors.fullName
                          ? "checkout-fullName-error"
                          : undefined
                      }
                      onChange={(event) =>
                        updateField("fullName", event.target.value)
                      }
                    />
                    {fieldErrors.fullName && (
                      <small
                        className="customer-checkout-field-error"
                        id="checkout-fullName-error"
                        role="alert"
                      >
                        {fieldErrors.fullName}
                      </small>
                    )}
                  </div>

                  <div className="customer-checkout-field">
                    <label htmlFor="checkout-phone">
                      Phone Number <span>*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+256 7XX XXX XXX"
                      maxLength={20}
                      required
                      value={formData.phone}
                      aria-invalid={Boolean(fieldErrors.phone)}
                      aria-describedby={
                        fieldErrors.phone ? "checkout-phone-error" : undefined
                      }
                      onChange={(event) =>
                        updateField("phone", event.target.value)
                      }
                    />
                    <small>
                      Enter a phone number where the delivery team can reach
                      you.
                    </small>
                    {fieldErrors.phone && (
                      <small
                        className="customer-checkout-field-error"
                        id="checkout-phone-error"
                        role="alert"
                      >
                        {fieldErrors.phone}
                      </small>
                    )}
                  </div>
                </div>

                <div className="customer-checkout-form-grid">
                  <div className="customer-checkout-field">
                    <label htmlFor="checkout-district">
                      District <span>*</span>
                    </label>
                    <input
                      id="checkout-district"
                      name="district"
                      type="text"
                      autoComplete="address-level1"
                      placeholder="e.g. Kampala"
                      maxLength={100}
                      required
                      value={formData.district}
                      aria-invalid={Boolean(fieldErrors.district)}
                      aria-describedby={
                        fieldErrors.district
                          ? "checkout-district-error"
                          : undefined
                      }
                      onChange={(event) =>
                        updateField("district", event.target.value)
                      }
                    />
                    {fieldErrors.district && (
                      <small
                        className="customer-checkout-field-error"
                        id="checkout-district-error"
                        role="alert"
                      >
                        {fieldErrors.district}
                      </small>
                    )}
                  </div>

                  <div className="customer-checkout-field">
                    <label htmlFor="checkout-city">
                      City / Town <span>*</span>
                    </label>
                    <input
                      id="checkout-city"
                      name="city"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="e.g. Entebbe"
                      maxLength={100}
                      required
                      value={formData.city}
                      aria-invalid={Boolean(fieldErrors.city)}
                      aria-describedby={
                        fieldErrors.city ? "checkout-city-error" : undefined
                      }
                      onChange={(event) =>
                        updateField("city", event.target.value)
                      }
                    />
                    {fieldErrors.city && (
                      <small
                        className="customer-checkout-field-error"
                        id="checkout-city-error"
                        role="alert"
                      >
                        {fieldErrors.city}
                      </small>
                    )}
                  </div>
                </div>

                <div className="customer-checkout-field">
                  <label htmlFor="checkout-address">
                    Delivery Address <span>*</span>
                  </label>
                  <textarea
                    id="checkout-address"
                    name="address"
                    autoComplete="street-address"
                    placeholder="Street, building, area, or other delivery details"
                    maxLength={255}
                    rows={3}
                    required
                    value={formData.address}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={
                      fieldErrors.address ? "checkout-address-error" : undefined
                    }
                    onChange={(event) =>
                      updateField("address", event.target.value)
                    }
                  />
                  {fieldErrors.address && (
                    <small
                      className="customer-checkout-field-error"
                      id="checkout-address-error"
                      role="alert"
                    >
                      {fieldErrors.address}
                    </small>
                  )}
                </div>

                <div className="customer-checkout-field">
                  <label htmlFor="checkout-instructions">
                    Additional Delivery Instructions
                    <span className="optional-label"> (Optional)</span>
                  </label>
                  <textarea
                    id="checkout-instructions"
                    name="instructions"
                    placeholder="Any additional instructions for your delivery?"
                    rows={3}
                    value={formData.instructions}
                    onChange={(event) =>
                      updateField("instructions", event.target.value)
                    }
                  />
                </div>

                <div className="customer-checkout-actions">
                  <Link
                    to="/customer/cart"
                    className="customer-checkout-back-link"
                  >
                    <ArrowLeft size={16} />
                    Back to Cart
                  </Link>
                  <button
                    type="submit"
                    className="customer-checkout-primary-button"
                    disabled={hasUnavailableItems || isSubmitting}
                  >
                    {isSubmitting
                      ? "Creating your order..."
                      : "Continue to Payment"}
                  </button>
                </div>
              </form>
            </section>

            <aside className="customer-checkout-summary">
              <h2>Order Summary</h2>
              <p className="customer-checkout-item-count">
                {cartCount} {cartCount === 1 ? "item" : "items"}
              </p>

              <div className="customer-checkout-products">
                {cartItems.map((item) => {
                  const isPet = item.item_type === "pet";

                  return (
                    <div className="customer-checkout-product" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          {isPet
                            ? `${item.business_name} · Pet · Qty: 1`
                            : `${item.business_name} · Merchandise · Qty: ${item.quantity}`}
                        </span>
                      </div>
                      <strong>{formatPrice(item.line_total)}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="customer-checkout-summary-row">
                <span>Pet Sales Subtotal</span>
                <strong>{formatSubtotal(petItems)}</strong>
              </div>
              <div className="customer-checkout-summary-row">
                <span>Merchandise Subtotal</span>
                <strong>{formatSubtotal(merchandiseItems)}</strong>
              </div>
              <div className="customer-checkout-summary-row">
                <span>Delivery Fee</span>
                <strong>Calculated separately</strong>
              </div>
              <div className="customer-checkout-total">
                <span>Combined Cart Total</span>
                <strong>{formatPrice(cartTotal)}</strong>
              </div>
              <p className="customer-checkout-delivery-note">
                Delivery fees, if applicable, will be calculated separately.
              </p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
