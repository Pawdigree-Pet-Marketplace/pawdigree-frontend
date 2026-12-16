import { useEffect, useState, type FormEvent } from "react";
import { ImagePlus, LoaderCircle, PawPrint, Trash2 } from "lucide-react";
import BackButton from "../../components/BackButton/BackButton";
import API_BASE_URL from "../../services/api";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";
import { Link } from "react-router-dom";
import { useFeedback } from "../../components/feedback";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import { useVendorBusiness } from "../../services/vendorBusinessStore";
import { vendorBusinessPath } from "../../services/vendorBusinessRoutes";
import { countWords } from "../../utils/petUtils";
import {
  getDescriptionErrorFromMessage,
  getListingDescriptionError,
  limitListingDescriptionWords,
  MAX_LISTING_DESCRIPTION_CHARACTERS,
  MAX_LISTING_DESCRIPTION_WORDS,
} from "../../utils/descriptionValidation";
import VendorPetBulkUpload from "../../components/vendor/VendorPetBulkUpload";
import "./VendorAddPetPage.css";

type Business = {
  id: string;
  name: string;
};

type BusinessResponse =
  | Business[]
  | {
      results: Business[];
    };

type PetPhoto = {
  file: File;
  preview: string;
};

type ListingType = "ADOPTION" | "SALE";

async function readError(response: Response): Promise<string> {
  if (response.status === 401) {
    return "Your session has expired. Please log in again.";
  }
  const data = await response.json().catch(() => null);

  if (data && typeof data === "object") {
    return (
      Object.entries(data as Record<string, unknown>)
        .map(([field, value]) => {
          const messages = Array.isArray(value)
            ? value.join(" ")
            : String(value);
          return `${field}: ${messages}`;
        })
        .join("\n") || `Request failed (${response.status}).`
    );
  }

  return `Request failed (${response.status}).`;
}

export default function VendorAddPetPage() {
  const activeBusiness = useVendorBusiness();
  const [listingMode, setListingMode] = useState<"individual" | "bulk">(
    "individual",
  );
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState("");
  const [listingType, setListingType] = useState<ListingType>("ADOPTION");
  const [name, setName] = useState("");
  const [species, setSpecies] = useState("Dog");
  const [breed, setBreed] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("UNKNOWN");
  const [size, setSize] = useState("MEDIUM");
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<PetPhoto[]>([]);
  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const feedback = useFeedback();
  const activeBusinessId = activeBusiness ? String(activeBusiness.id) : null;
  const selectedBusinessId = activeBusinessId ?? businessId;
  const loadingBusinessOptions = !activeBusiness && loadingBusinesses;

  useEffect(() => {
    document.title = "Add Pet Listing - Pawdigree";
    if (activeBusinessId !== null) return;
    let cancelled = false;

    async function loadBusinesses() {
      try {
        const response = await vendorAuthenticatedFetch(
          `${API_BASE_URL}/api/businesses/`,
        );

        if (!response.ok) {
          throw new Error(await readError(response));
        }

        const data = (await response.json()) as BusinessResponse;
        const items = Array.isArray(data) ? data : data.results;

        if (cancelled) return;
        setBusinesses(items);
        if (items.length > 0) {
          setBusinessId(items[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load your businesses.",
          );
        }
      } finally {
        if (!cancelled) setLoadingBusinesses(false);
      }
    }

    void loadBusinesses();
    return () => {
      cancelled = true;
    };
  }, [activeBusinessId]);

  function addPhotos(files: FileList | null) {
    if (!files) return;

    setError("");

    const selected = Array.from(files);
    const validTypes = ["image/jpeg", "image/png", "image/webp"];

    const invalidFile = selected.find(
      (file) => !validTypes.includes(file.type),
    );

    if (invalidFile) {
      setError("Please upload JPG, PNG or WebP images only.");
      return;
    }

    const tooLarge = selected.find((file) => file.size > 5 * 1024 * 1024);

    if (tooLarge) {
      setError("Each photo must be 5 MB or smaller.");
      return;
    }

    setPhotos((current) => [
      ...current,
      ...selected.map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      })),
    ]);
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const photo = current[index];

      if (photo) URL.revokeObjectURL(photo.preview);

      return current.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setDescriptionError("");

    if (!selectedBusinessId) {
      setError("You need a registered business before adding a pet listing.");
      return;
    }

    if (photos.length === 0) {
      setError("Please upload at least one photo of the pet.");
      return;
    }

    if (listingType === "SALE" && (!price || Number(price) <= 0)) {
      setError("Enter a price greater than zero for a sale listing.");
      return;
    }

    const validationError = getListingDescriptionError(description);
    if (validationError) {
      setDescriptionError(validationError);
      return;
    }

    const formData = new FormData();
    formData.append("business", selectedBusinessId);
    formData.append("listing_type", listingType);
    formData.append("name", name.trim());
    formData.append("species", species.trim());
    formData.append("breed", breed.trim());
    formData.append("age", age);
    formData.append("gender", gender);
    formData.append("size", size);
    formData.append("description", description.trim());

    if (listingType === "SALE") {
      formData.append("price", price);
    }

    photos.forEach(({ file }) => {
      formData.append("images", file);
    });

    setSubmitting(true);

    try {
      const response = await vendorAuthenticatedFetch(
        `${API_BASE_URL}/api/pets/${activeBusiness ? `?business_id=${encodeURIComponent(selectedBusinessId)}` : ""}`,
        {
          method: "POST",
          body: formData,
        },
      );

      if (!response.ok) {
        throw new Error(await readError(response));
      }

      void feedback.alert({
        title: "Pet listing submitted",
        description:
          "Your pet listing was submitted successfully. It may need approval before appearing publicly.",
        variant: "success",
      });

      photos.forEach(({ preview }) => URL.revokeObjectURL(preview));
      setPhotos([]);
      setName("");
      setBreed("");
      setAge("");
      setDescription("");
      setDescriptionError("");
      setPrice("");
      setListingType("ADOPTION");
      setSpecies("Dog");
      setGender("UNKNOWN");
      setSize("MEDIUM");
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setDescriptionError(getDescriptionErrorFromMessage(message) ?? "");
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit your listing. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <VendorLayout
      title="Add a pet listing"
      description="Share a new pet with the Pawdigree community."
      vendorWorkspace
    >
      <div className="dashboard-content vendor-pet-page">
        <BackButton
          fallback={
            activeBusiness
              ? vendorBusinessPath(String(activeBusiness.id), "listings")
              : "/vendor/listings"
          }
          label="Back to listings"
        />

        <div
          className="pet-listing-mode"
          role="group"
          aria-label="Choose how to add pet listings"
        >
          <button
            type="button"
            className={listingMode === "individual" ? "active" : ""}
            aria-pressed={listingMode === "individual"}
            onClick={() => setListingMode("individual")}
          >
            Individual listing
          </button>
          <button
            type="button"
            className={listingMode === "bulk" ? "active" : ""}
            aria-pressed={listingMode === "bulk"}
            onClick={() => setListingMode("bulk")}
          >
            Bulk upload (CSV)
          </button>
        </div>

        {listingMode === "individual" ? (
          <form className="pet-listing-form" onSubmit={handleSubmit}>
            <section className="pet-form-section">
              <div className="pet-section-heading">
                <span className="pet-section-icon">
                  <PawPrint size={20} />
                </span>
                <div>
                  <h2>Pet information</h2>
                  <p>Start with the basic details about this pet.</p>
                </div>
              </div>

              {!activeBusiness && (
                <label className="pet-field">
                  Your business <span></span>
                  <select
                    value={businessId}
                    onChange={(event) => setBusinessId(event.target.value)}
                    disabled={loadingBusinessOptions || businesses.length === 0}
                    required
                  >
                    <option value="">
                      {loadingBusinessOptions
                        ? "Loading your businesses..."
                        : "Select a business"}
                    </option>
                    {businesses.map((business) => (
                      <option key={business.id} value={business.id}>
                        {business.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {!activeBusiness &&
                !loadingBusinessOptions &&
                businesses.length === 0 && (
                  <p className="pet-inline-note">
                    No registered business was found. Register your business
                    before creating a listing.{" "}
                    <Link to="/business-registration">Register a business</Link>
                  </p>
                )}

              <div className="pet-field">
                <span className="pet-label">
                  Listing type <span></span>
                </span>
                <div className="pet-choice-group">
                  <label
                    className={listingType === "ADOPTION" ? "selected" : ""}
                  >
                    <input
                      type="radio"
                      name="listingType"
                      value="ADOPTION"
                      checked={listingType === "ADOPTION"}
                      onChange={() => setListingType("ADOPTION")}
                    />
                    Adoption
                  </label>
                  <label className={listingType === "SALE" ? "selected" : ""}>
                    <input
                      type="radio"
                      name="listingType"
                      value="SALE"
                      checked={listingType === "SALE"}
                      onChange={() => setListingType("SALE")}
                    />
                    For sale
                  </label>
                </div>
              </div>

              <div className="pet-form-grid">
                <label className="pet-field">
                  Pet name <span></span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    placeholder="e.g. Bella"
                    required
                  />
                </label>

                <label className="pet-field">
                  Species <span></span>
                  <select
                    value={species}
                    onChange={(event) => setSpecies(event.target.value)}
                    required
                  >
                    <option value="Dog">Dogs</option>
                    <option value="Cat">Cats</option>
                    <option value="Fish">Fish</option>
                    <option value="Bird">Birds</option>
                  </select>
                </label>

                <label className="pet-field">
                  Breed
                  <input
                    value={breed}
                    onChange={(event) => setBreed(event.target.value)}
                    maxLength={100}
                    placeholder="e.g. German Shepherd"
                  />
                </label>

                <label className="pet-field">
                  Age in months <span></span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={age}
                    onChange={(event) => setAge(event.target.value)}
                    placeholder="e.g. 8"
                    required
                  />
                </label>

                <label className="pet-field">
                  Gender <span></span>
                  <select
                    value={gender}
                    onChange={(event) => setGender(event.target.value)}
                    required
                  >
                    <option value="UNKNOWN">Not specified</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                  </select>
                </label>

                <label className="pet-field">
                  Size <span></span>
                  <select
                    value={size}
                    onChange={(event) => setSize(event.target.value)}
                    required
                  >
                    <option value="SMALL">Small</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LARGE">Large</option>
                  </select>
                </label>

                {listingType === "SALE" && (
                  <label className="pet-field">
                    Price (UGX) <span></span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      placeholder="Enter sale price"
                      required
                    />
                  </label>
                )}
              </div>

              <label className="pet-field">
                Description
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
                  aria-describedby="pet-description-count pet-description-error"
                  aria-invalid={Boolean(descriptionError)}
                  placeholder="Tell customers about this pet, its personality and care needs..."
                />
                <span
                  id="pet-description-count"
                  className="pet-description-count"
                >
                  {countWords(description)} / {MAX_LISTING_DESCRIPTION_WORDS}{" "}
                  words
                </span>
                {descriptionError && (
                  <span
                    id="pet-description-error"
                    className="field-error"
                    role="alert"
                  >
                    {descriptionError}
                  </span>
                )}
              </label>
            </section>

            <section className="pet-form-section">
              <div className="pet-section-heading">
                <span className="pet-section-icon">
                  <ImagePlus size={20} />
                </span>
                <div>
                  <h2>Pet photos</h2>
                  <p>
                    Upload multiple clear photos. The first photo will be the
                    primary image.
                  </p>
                </div>
              </div>

              <label className="pet-upload-area">
                <ImagePlus size={30} />
                <strong>Choose pet photos</strong>
                <span>JPG, PNG or WebP · Maximum 5 MB per photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(event) => {
                    addPhotos(event.target.files);
                    event.target.value = "";
                  }}
                />
              </label>

              {photos.length > 0 && (
                <div className="pet-photo-grid">
                  {photos.map((photo, index) => (
                    <div className="pet-photo-card" key={photo.preview}>
                      <img
                        src={photo.preview}
                        alt={`Pet preview ${index + 1}`}
                      />
                      {index === 0 && (
                        <span className="pet-primary-badge">Primary photo</span>
                      )}
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        aria-label={`Remove photo ${index + 1}`}
                        title="Remove photo"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="pet-photo-count">
                {photos.length} {photos.length === 1 ? "photo" : "photos"}{" "}
                selected
              </p>
            </section>

            {error && (
              <p className="pet-form-message error" role="alert">
                {error}
              </p>
            )}

            <div className="pet-form-actions">
              <Link to="/vendor/listings" className="pet-cancel-button">
                Cancel
              </Link>
              <button
                className="pet-submit-button"
                type="submit"
                disabled={
                  submitting ||
                  loadingBusinessOptions ||
                  (!activeBusiness && businesses.length === 0)
                }
              >
                {submitting ? (
                  <>
                    <LoaderCircle className="pet-spinner" size={18} />
                    Submitting...
                  </>
                ) : (
                  "Submit listing"
                )}
              </button>
            </div>
          </form>
        ) : (
          <VendorPetBulkUpload />
        )}
      </div>
    </VendorLayout>
  );
}
