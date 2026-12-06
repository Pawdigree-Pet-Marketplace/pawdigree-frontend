import { useEffect, useState, type FormEvent } from "react";
import {
  BriefcaseBusiness,
  Clock3,
  ImagePlus,
  Info,
  LoaderCircle,
  Wallet,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import BackButton from "../../components/BackButton/BackButton";
import WeeklyHoursEditor from "../../components/vendor/WeeklyHoursEditor/WeeklyHoursEditor";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import API_BASE_URL from "../../services/api";
import {
  categoryKindForBusinessType,
  getCategories,
  type Category,
} from "../../services/categoryService";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";
import { useVendorBusiness } from "../../services/vendorBusinessStore";
import { vendorBusinessPath } from "../../services/vendorBusinessRoutes";
import { countWords } from "../../utils/petUtils";
import {
  validateWeeklyHours,
  type AvailabilityWindow,
} from "../../utils/weeklyHours";
import {
  getDescriptionErrorFromMessage,
  getListingDescriptionError,
  limitListingDescriptionWords,
  MAX_LISTING_DESCRIPTION_CHARACTERS,
  MAX_LISTING_DESCRIPTION_WORDS,
} from "../../utils/descriptionValidation";
import "./VendorAddServicePage.css";

type Business = { id: string; name: string; business_type?: string | null };
type BusinessResponse = Business[] | { results?: Business[] };
const SERVICE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SERVICE_IMAGE_SIZE = 5 * 1024 * 1024;

async function readError(response: Response): Promise<string> {
  if (response.status === 401)
    return "Your session has expired. Please log in again.";
  const data: unknown = await response.json().catch(() => null);
  if (data && typeof data === "object") {
    const message = Object.entries(data as Record<string, unknown>)
      .map(
        ([field, value]) =>
          `${field}: ${Array.isArray(value) ? value.join(" ") : String(value)}`,
      )
      .join("\n");
    if (message) return message;
  }
  return `Request failed (${response.status}). Please try again.`;
}

export default function VendorAddServicePage() {
  const activeBusiness = useVendorBusiness();
  const activeBusinessId = activeBusiness ? String(activeBusiness.id) : null;
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState("");
  const [businessesLoading, setBusinessesLoading] = useState(
    activeBusinessId === null,
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("");
  const [serviceImage, setServiceImage] = useState<File | null>(null);
  const [serviceImagePreview, setServiceImagePreview] = useState("");
  // A service can't be saved without opening hours, or customers could never book it.
  const [availability, setAvailability] = useState<AvailabilityWindow[]>([]);
  const [availabilityError, setAvailabilityError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const selectedBusinessId = activeBusinessId ?? businessId;
  const selectedBusiness =
    activeBusiness ??
    businesses.find((business) => String(business.id) === selectedBusinessId);
  const categoryKind = categoryKindForBusinessType(
    selectedBusiness?.business_type,
  );
  const visibleCategories = categories.filter(
    (category) => category.is_active && category.kind === categoryKind,
  );
  const loading = businessesLoading || categoriesLoading;

  useEffect(
    () => () => {
      if (serviceImagePreview) URL.revokeObjectURL(serviceImagePreview);
    },
    [serviceImagePreview],
  );

  useEffect(() => {
    document.title = "Add Service - Pawdigree";
    let cancelled = false;

    async function loadBusinesses() {
      if (activeBusinessId !== null) {
        setBusinessesLoading(false);
        return;
      }
      setBusinessesLoading(true);
      try {
        const response = await vendorAuthenticatedFetch(
          `${API_BASE_URL}/api/businesses/`,
        );
        if (!response.ok) throw new Error(await readError(response));
        const data = (await response.json()) as BusinessResponse;
        const businessOptions = Array.isArray(data)
          ? data
          : (data.results ?? []);
        if (cancelled) return;
        setBusinesses(businessOptions);
        setBusinessId((current) => current || businessOptions[0]?.id || "");
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof Error
              ? err.message
              : "Could not load service options.",
          );
      } finally {
        if (!cancelled) setBusinessesLoading(false);
      }
    }

    void loadBusinesses();
    return () => {
      cancelled = true;
    };
  }, [activeBusinessId]);

  useEffect(() => {
    let cancelled = false;
    if (!categoryKind) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setCategories([]);
        setCategoryId("");
        setCategoriesLoading(false);
      });
      return;
    }

    void Promise.resolve().then(() => {
      if (!cancelled) setCategoriesLoading(true);
    });
    getCategories(categoryKind)
      .then((options) => {
        if (cancelled) return;
        setCategories(options);
        setCategoryId(options[0] ? String(options[0].id) : "");
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(
            err instanceof Error
              ? err.message
              : "Could not load service categories.",
          );
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBusinessId, categoryKind]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setDescriptionError("");
    setAvailabilityError("");
    const validationError = getListingDescriptionError(description);
    if (validationError) {
      setDescriptionError(validationError);
      return;
    }
    const hoursError = validateWeeklyHours(availability, Number(duration));
    if (hoursError) {
      setAvailabilityError(hoursError);
      return;
    }
    const selectedCategory = visibleCategories.find(
      (item) => String(item.id) === categoryId,
    );
    if (!selectedBusinessId || !selectedCategory) {
      setError("Select a business and service category before saving.");
      return;
    }
    setSubmitting(true);
    try {
      const fields = {
        business: selectedBusinessId,
        category: selectedCategory.id,
        name: serviceName.trim(),
        service_type: selectedCategory.name,
        description: description.trim(),
        price,
        duration: String(Number(duration)),
        availability_status: "available",
      };
      const body: FormData | string = serviceImage
        ? (() => {
            const formData = new FormData();
            Object.entries(fields).forEach(([key, value]) =>
              formData.append(key, String(value)),
            );
            formData.append("availability", JSON.stringify(availability));
            formData.append("image", serviceImage);
            return formData;
          })()
        : JSON.stringify({
            ...fields,
            duration: Number(duration),
            availability,
          });
      const response = await vendorAuthenticatedFetch(
        `${API_BASE_URL}/api/services/${activeBusinessId !== null ? `?business_id=${encodeURIComponent(selectedBusinessId)}` : ""}`,
        {
          method: "POST",
          ...(serviceImage
            ? {}
            : { headers: { "Content-Type": "application/json" } }),
          body,
        },
      );
      if (!response.ok) throw new Error(await readError(response));
      setSuccess("Your service was saved and is awaiting review.");
      setServiceName("");
      setDescription("");
      setPrice("");
      setDuration("");
      setAvailability([]);
      setServiceImage(null);
      setServiceImagePreview("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setDescriptionError(getDescriptionErrorFromMessage(message) ?? "");
      setError(
        err instanceof Error
          ? err.message
          : "Could not save your service. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const hasFormOptions = Boolean(
    selectedBusinessId && visibleCategories.length > 0,
  );

  return (
    <VendorLayout
      title="Add a service"
      description="Tell customers about the care and services your business offers."
      vendorWorkspace
    >
      <div className="dashboard-content vendor-service-page">
        <BackButton
          fallback={
            activeBusiness
              ? vendorBusinessPath(String(activeBusiness.id), "dashboard")
              : "/vendor/dashboard"
          }
          label="Back to dashboard"
        />
        <form className="service-listing-form" onSubmit={handleSubmit}>
          <section className="service-form-section">
            <div className="service-section-heading">
              <span className="service-section-icon">
                <BriefcaseBusiness size={20} />
              </span>
              <div>
                <h2>Service details</h2>
                <p>Give customers the key details they need before booking.</p>
              </div>
            </div>

            {loading && (
              <p className="service-form-message" role="status">
                Loading your businesses and service categories...
              </p>
            )}
            {!activeBusiness && (
              <label className="service-field">
                Your business <span aria-hidden="true"></span>
                <select
                  value={businessId}
                  onChange={(event) => setBusinessId(event.target.value)}
                  disabled={loading || businesses.length === 0}
                  required
                >
                  <option value="">
                    {loading ? "Loading businesses..." : "Select a business"}
                  </option>
                  {businesses.map((business) => (
                    <option key={business.id} value={business.id}>
                      {business.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!activeBusiness && !loading && businesses.length === 0 && (
              <p className="service-inline-note">
                Register a business before adding a service.{" "}
                <Link to="/business-registration">Register a business</Link>
              </p>
            )}

            <label className="service-field">
              Service category <span aria-hidden="true"></span>
              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                disabled={loading || visibleCategories.length === 0}
                required
              >
                <option value="">
                  {loading ? "Loading categories..." : "Select a category"}
                </option>
                {visibleCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            {!loading && visibleCategories.length === 0 && !error && (
              <p className="service-inline-note">
                No service categories are available yet. Please try again later.
              </p>
            )}

            <label className="service-field">
              Service name <span aria-hidden="true"></span>
              <input
                value={serviceName}
                onChange={(event) => setServiceName(event.target.value)}
                maxLength={150}
                placeholder="e.g. Full dog grooming"
                autoComplete="off"
                required
              />
            </label>
            <label className="service-field">
              Description <span aria-hidden="true"></span>
              <textarea
                value={description}
                onChange={(event) => {
                  const limited = limitListingDescriptionWords(
                    event.target.value,
                  );
                  setDescription(limited);
                  setDescriptionError(
                    limited === event.target.value
                      ? ""
                      : "Description is limited to 300 words.",
                  );
                }}
                rows={5}
                maxLength={MAX_LISTING_DESCRIPTION_CHARACTERS}
                aria-describedby="service-description-count service-description-error"
                aria-invalid={Boolean(descriptionError)}
                placeholder="Describe what the service includes and who it is for..."
                required
              />
              <small id="service-description-count">
                {countWords(description)} / {MAX_LISTING_DESCRIPTION_WORDS}{" "}
                words
              </small>
              {descriptionError && (
                <small
                  id="service-description-error"
                  className="field-error"
                  role="alert"
                >
                  {descriptionError}
                </small>
              )}
            </label>
            <div className="service-form-grid">
              <label className="service-field">
                Price (UGX) <span aria-hidden="true"></span>
                <span className="service-input-wrap">
                  <Wallet size={17} aria-hidden="true" />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    placeholder="e.g. 50000"
                    required
                  />
                </span>
              </label>
              <label className="service-field">
                Duration (minutes) <span aria-hidden="true"></span>
                <span className="service-input-wrap">
                  <Clock3 size={17} aria-hidden="true" />
                  <input
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={duration}
                    onChange={(event) => setDuration(event.target.value)}
                    placeholder="e.g. 60"
                    required
                  />
                </span>
              </label>
            </div>

            <WeeklyHoursEditor
              value={availability}
              onChange={(next) => {
                setAvailability(next);
                setAvailabilityError("");
              }}
              error={availabilityError}
            />

            <div className="service-field">
              <span className="service-image-label">
                Service image <span>(optional)</span>
              </span>
              <p className="service-image-help">
                Add one clear photo. JPEG, PNG or WebP, up to 5 MB.
              </p>
              <label className="service-image-picker">
                <ImagePlus size={19} aria-hidden="true" />
                <span>
                  {serviceImage ? "Choose a different image" : "Choose image"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Choose service image"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!file) return;
                    if (!SERVICE_IMAGE_TYPES.includes(file.type)) {
                      setError("Choose a JPEG, PNG or WebP image.");
                      return;
                    }
                    if (file.size > MAX_SERVICE_IMAGE_SIZE) {
                      setError("The service image must be 5 MB or smaller.");
                      return;
                    }
                    setError("");
                    setServiceImage(file);
                    setServiceImagePreview(URL.createObjectURL(file));
                  }}
                />
              </label>
              {serviceImagePreview && (
                <div className="service-image-preview">
                  <img
                    src={serviceImagePreview}
                    alt={`Preview of ${serviceImage?.name ?? "selected service image"}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setServiceImage(null);
                      setServiceImagePreview("");
                    }}
                    aria-label="Remove selected service image"
                  >
                    <X size={16} /> Remove image
                  </button>
                </div>
              )}
            </div>
          </section>

          <aside className="service-unavailable-note" role="note">
            <Info size={20} aria-hidden="true" />
            <p>
              New service listings are reviewed before they appear in customer
              discovery. Their review status is separate from service
              availability. Customers can only book the days and hours you set
              here, and you can change them later from Availability.
            </p>
          </aside>

          {error && (
            <p className="service-form-message error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="service-form-message success" role="status">
              {success}
            </p>
          )}
          <div className="service-form-actions">
            <Link to="/vendor/dashboard" className="service-cancel-button">
              Cancel
            </Link>
            <button
              className="service-submit-button"
              type="submit"
              disabled={loading || submitting || !hasFormOptions}
            >
              {submitting ? (
                <>
                  <LoaderCircle className="service-spinner" size={18} />{" "}
                  Saving...
                </>
              ) : (
                "Save service"
              )}
            </button>
          </div>
        </form>
      </div>
    </VendorLayout>
  );
}
