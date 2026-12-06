import { useEffect, useMemo, useState } from "react";
import { ImageOff, PawPrint, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";
import { useComparison } from "../../context/ComparisonContext";
import {
  compareListings,
  type ComparisonPet,
  type ComparisonProduct,
  type ComparisonResponse,
  type ComparisonResult,
  type ComparisonService,
  type ComparisonListingType,
} from "../../services/comparisonApi";
import API_BASE_URL from "../../services/api";
import { formatAge, formatPrice } from "../../utils/petUtils";
import "./ListingComparisonPage.css";

interface ComparisonColumn {
  id: number;
  name: string;
  image?: string;
  detailUrl: string;
  values: Record<string, string>;
}

interface ComparisonModel {
  listing_type: ComparisonListingType;
  label: string;
  browseUrl: string;
  browseLabel: string;
  rows: string[];
  columns: ComparisonColumn[];
}

type ValidatedComparison =
  | { listing_type: "product"; results: ComparisonProduct[] }
  | { listing_type: "service"; results: ComparisonService[] }
  | { listing_type: "pet"; results: ComparisonPet[] };

type LoadState =
  | { key: string; status: "ready"; model: ComparisonModel }
  | { key: string; status: "error"; message: string };

function isProduct(result: ComparisonResult): result is ComparisonProduct {
  return "id" in result && "main_image" in result;
}

function isService(result: ComparisonResult): result is ComparisonService {
  return "service_id" in result;
}

function isPet(result: ComparisonResult): result is ComparisonPet {
  return "pet_id" in result;
}

function resultId(result: ComparisonResult): number {
  if ("id" in result) return result.id;
  if ("service_id" in result) return result.service_id;
  return result.pet_id;
}

function validateResponse(
  response: ComparisonResponse,
  listingType: ComparisonListingType,
  listingIds: number[],
  petSubtype?: "SALE" | "ADOPTION",
): ValidatedComparison {
  if (
    response.listing_type !== listingType ||
    !Array.isArray(response.results) ||
    response.results.length !== listingIds.length
  ) {
    throw new Error(
      "The comparison response did not include every selected listing. Some listings may no longer be publicly available.",
    );
  }

  const resultsById = new Map<number, ComparisonResult>();
  for (const result of response.results) {
    const id = resultId(result);
    if (resultsById.has(id)) {
      throw new Error(
        "The comparison response did not include every selected listing. Some listings may no longer be publicly available.",
      );
    }
    resultsById.set(id, result);
  }
  const orderedResults = listingIds.map((id) => resultsById.get(id));

  if (orderedResults.some((result) => result === undefined)) {
    throw new Error(
      "The comparison response did not include every selected listing. Some listings may no longer be publicly available.",
    );
  }

  const results = orderedResults.filter(
    (result): result is ComparisonResult => result !== undefined,
  );

  if (listingType === "product") {
    const products = results.filter(isProduct);
    if (products.length !== results.length) {
      throw new Error("The comparison response contained an invalid product.");
    }
    return { listing_type: "product", results: products };
  }

  if (listingType === "service") {
    const services = results.filter(isService);
    if (services.length !== results.length) {
      throw new Error("The comparison response contained an invalid service.");
    }
    return { listing_type: "service", results: services };
  }

  const pets = results.filter(isPet);
  if (pets.length !== results.length) {
    throw new Error("The comparison response contained an invalid pet.");
  }
  if (petSubtype && !pets.every((pet) => pet.listing_type === petSubtype)) {
    throw new Error(
      "The comparison response contains a pet with a different listing type.",
    );
  }
  return { listing_type: "pet", results: pets };
}

function imageUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (!API_BASE_URL) return path;

  try {
    return new URL(path, `${new URL(API_BASE_URL).origin}/`).href;
  } catch {
    return path;
  }
}

function displayText(value?: string | null): string {
  if (!value?.trim()) return "Not specified";
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function priceText(price: string | number | null): string {
  return formatPrice(price) ?? "Price unavailable";
}

function ratingText(rating: number, reviewCount: number): string {
  if (!Number.isFinite(rating) || reviewCount < 1) return "Not rated yet";
  return `${rating.toFixed(1)} / 5`;
}

function reviewText(reviewCount: number): string {
  const count = Number.isFinite(reviewCount) ? reviewCount : 0;
  return `${count} ${count === 1 ? "review" : "reviews"}`;
}

function durationText(duration: number): string {
  if (!Number.isFinite(duration) || duration < 1) return "Not specified";
  if (duration < 60) return `${duration} minutes`;
  const hours = Math.floor(duration / 60);
  const minutes = duration % 60;
  return minutes
    ? `${hours} hr ${minutes} min`
    : `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

function descriptionText(description: string | null): string {
  return description?.trim() || "No description provided.";
}

function buildModel(comparison: ValidatedComparison): ComparisonModel {
  if (comparison.listing_type === "product") {
    return {
      listing_type: "product",
      label: "Products",
      browseUrl: "/merchandise",
      browseLabel: "Browse merchandise",
      rows: [
        "Price",
        "Category",
        "Business",
        "Availability",
        "Average rating",
        "Reviews",
        "Description",
      ],
      columns: comparison.results.map((product) => ({
        id: product.id,
        name: product.name,
        image: imageUrl(
          product.main_image ?? product.images?.[0]?.image ?? undefined,
        ),
        detailUrl: `/merchandise/${product.id}`,
        values: {
          Price: priceText(product.price),
          Category: displayText(product.category_name),
          Business: displayText(product.business_name),
          Availability: product.is_available ? "Available" : "Unavailable",
          "Average rating": ratingText(
            product.average_rating,
            product.review_count,
          ),
          Reviews: reviewText(product.review_count),
          Description: descriptionText(product.description),
        },
      })),
    };
  }

  if (comparison.listing_type === "service") {
    return {
      listing_type: "service",
      label: "Services",
      browseUrl: "/services",
      browseLabel: "Browse services",
      rows: [
        "Service type",
        "Category",
        "Price",
        "Duration",
        "Availability status",
        "Provider",
        "District",
        "Average rating",
        "Reviews",
        "Description",
      ],
      columns: comparison.results.map((service) => ({
        id: service.service_id,
        name: service.name,
        image: imageUrl(service.image),
        detailUrl: `/services/${service.service_id}`,
        values: {
          "Service type": displayText(service.service_type),
          Category: displayText(service.category_name),
          Price: priceText(service.price),
          Duration: durationText(service.duration),
          "Availability status": displayText(service.availability_status),
          Provider: displayText(service.business_name),
          District: displayText(service.city_district),
          "Average rating": ratingText(
            service.average_rating,
            service.review_count,
          ),
          Reviews: reviewText(service.review_count),
          Description: descriptionText(service.description),
        },
      })),
    };
  }

  const isAdoption = comparison.results[0]?.listing_type === "ADOPTION";
  const rows = [
    "Listing type",
    "Species",
    "Breed",
    "Age",
    "Gender",
    "Size",
    ...(isAdoption ? ["Adoption status"] : ["Price"]),
    "Business",
    "District",
    "Average rating",
    "Reviews",
    "Description",
  ];

  return {
    listing_type: "pet",
    label: isAdoption ? "Pets for adoption" : "Pets for sale",
    browseUrl: "/explore-pets",
    browseLabel: "Browse pets",
    rows,
    columns: comparison.results.map((pet) => {
      const primaryImage =
        pet.images?.find((image) => image.is_primary && image.image)?.image ??
        pet.images?.find((image) => image.image)?.image;
      const age = Number.isFinite(pet.age) ? formatAge(pet.age) : "Not specified";
      const attributes: Record<string, string> = {
        "Listing type": pet.listing_type === "ADOPTION" ? "For adoption" : "For sale",
        Species: displayText(pet.species),
        Breed: displayText(pet.breed),
        Age: age,
        Gender: displayText(pet.gender),
        Size: displayText(pet.size),
        Business: displayText(pet.business_name),
        District: displayText(pet.city_district),
        "Average rating": ratingText(pet.average_rating, pet.review_count),
        Reviews: reviewText(pet.review_count),
        Description: descriptionText(pet.description),
      };

      if (pet.listing_type === "ADOPTION") {
        attributes["Adoption status"] = displayText(pet.adoption_status);
      } else {
        attributes.Price = priceText(pet.price);
      }

      return {
        id: pet.pet_id,
        name: pet.name,
        image: imageUrl(primaryImage),
        detailUrl: `/pets/${pet.pet_id}`,
        values: attributes,
      };
    }),
  };
}

function requestErrorMessage(error: unknown): string {
  const detail =
    error instanceof Error
      ? error.message
      : "Please try again in a moment.";
  if (/missing|unavailable|not publicly available|not found/i.test(detail)) {
    return `One or more selected listings are no longer publicly available. Remove an unavailable listing and try again. ${detail}`;
  }
  return `We couldn’t load this comparison. ${detail}`;
}

function ComparisonImage({
  src,
  name,
}: {
  src?: string;
  name: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="listing-comparison-image-fallback"
        role="img"
        aria-label={`${name} image unavailable`}
      >
        <ImageOff size={25} aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      className="listing-comparison-image"
      src={src}
      alt={name}
      onError={() => setFailed(true)}
    />
  );
}

function BrowseLinks() {
  return (
    <nav className="listing-comparison-browse" aria-label="Browse listings">
      <Link to="/merchandise">Browse merchandise</Link>
      <Link to="/services">Browse services</Link>
      <Link to="/explore-pets">Browse pets</Link>
    </nav>
  );
}

function ListingSelectionList({
  selectedListings,
  removeListing,
}: {
  selectedListings: ReturnType<
    ReturnType<typeof useComparison>["getSelectedListings"]
  >;
  removeListing: (listingId: number) => void;
}) {
  return (
    <ul className="listing-comparison-selection-list">
      {selectedListings.map((listing) => (
        <li key={`${listing.listing_type}-${listing.listing_id}`}>
          <span>
            Listing #{listing.listing_id} selected
          </span>
          <button
            type="button"
            className="listing-comparison-remove"
            aria-label={`Remove listing ${listing.listing_id} from comparison`}
            onClick={() => removeListing(listing.listing_id)}
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}

function ComparisonTable({
  model,
  removeListing,
}: {
  model: ComparisonModel;
  removeListing: (listingId: number) => void;
}) {
  return (
    <div
      className="listing-comparison-table-scroll"
      role="region"
      aria-label={`${model.label} comparison table`}
      tabIndex={0}
    >
      <table className="listing-comparison-table">
        <caption className="listing-comparison-visually-hidden">
          Side-by-side comparison of {model.label.toLowerCase()}
        </caption>
        <thead>
          <tr>
            <th scope="col">Details</th>
            {model.columns.map((column) => (
              <th
                scope="col"
                key={`${model.listing_type}-${column.id}`}
                className="listing-comparison-column"
              >
                <ComparisonImage src={column.image} name={column.name} />
                <Link
                  className="listing-comparison-name"
                  to={column.detailUrl}
                >
                  {column.name}
                </Link>
                <button
                  type="button"
                  className="listing-comparison-remove"
                  aria-label={`Remove ${column.name} from comparison`}
                  onClick={() => removeListing(column.id)}
                >
                  Remove
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {model.rows.map((row) => (
            <tr key={row}>
              <th scope="row">{row}</th>
              {model.columns.map((column) => (
                <td key={`${column.id}-${row}`}>
                  {column.values[row] || "Not specified"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ListingComparisonPage() {
  const {
    selectedListings,
    canCompare,
    clearComparison,
    removeListing,
    enforceSelectionRules,
  } = useComparison();
  const [loadState, setLoadState] = useState<LoadState | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const listingType = selectedListings[0]?.listing_type;
  const selectionKey = useMemo(
    () =>
      selectedListings
        .map(
          ({ listing_type, listing_id, pet_listing_subtype }) =>
            `${listing_type}:${listing_id}:${pet_listing_subtype ?? ""}`,
        )
        .join("|"),
    [selectedListings],
  );
  const requestKey = `${selectionKey}:${retryCount}`;
  const currentRule = enforceSelectionRules();

  useEffect(() => {
    if (!canCompare || !listingType) {
      return;
    }

    let active = true;
    const listingIds = selectedListings.map(({ listing_id }) => listing_id);
    const petSubtype = selectedListings[0]?.pet_listing_subtype;

    void compareListings(listingType, listingIds)
      .then((response) =>
        buildModel(
          validateResponse(response, listingType, listingIds, petSubtype),
        ),
      )
      .then((model) => {
        if (active) {
          setLoadState({ key: requestKey, status: "ready", model });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadState({
            key: requestKey,
            status: "error",
            message: requestErrorMessage(error),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    canCompare,
    listingType,
    selectedListings,
    requestKey,
    retryCount,
  ]);

  const currentLoadState = loadState?.key === requestKey ? loadState : null;

  return (
    <main className="listing-comparison-page">
      <div className="listing-comparison-container">
        <header className="listing-comparison-hero">
          <div className="listing-comparison-hero-decor" aria-hidden="true">
            <PawPrint className="listing-comparison-paw" size={48} />
            <Sparkles className="listing-comparison-sparkle" size={24} />
          </div>
          <p className="listing-comparison-eyebrow">PAWDIGREE COMPARISON</p>
          <h1>Compare listings</h1>
          <p>
            Compare options from Pawdigree vendors side by side and choose what
            works best for you.
          </p>
        </header>

        <section className="listing-comparison-content">
          <div className="listing-comparison-toolbar">
            <p>
              {selectedListings.length} of 3 listings selected
              {listingType ? ` · ${displayText(listingType)}` : ""}
            </p>
            {selectedListings.length > 0 && (
              <Button
                variant="ghost"
                className="listing-comparison-clear"
                onClick={clearComparison}
              >
                Clear Comparison
              </Button>
            )}
          </div>

          {selectedListings.length === 0 ? (
            <section className="listing-comparison-empty">
              <PawPrint size={34} aria-hidden="true" />
              <h2>Your comparison is empty</h2>
              <p>
                Add two or three products, services, or pets from their
                listings to compare them here.
              </p>
              <BrowseLinks />
            </section>
          ) : selectedListings.length < 2 ? (
            <section className="listing-comparison-prompt">
              <h2>Select one more listing</h2>
              <p>
                Select at least two listings of the same type to start a
                comparison.
              </p>
              <ListingSelectionList
                selectedListings={selectedListings}
                removeListing={removeListing}
              />
              {listingType && (
                <Link
                  className="listing-comparison-browse-one"
                  to={
                    listingType === "product"
                      ? "/merchandise"
                      : listingType === "service"
                        ? "/services"
                        : "/explore-pets"
                  }
                >
                  {listingType === "product"
                    ? "Browse merchandise"
                    : listingType === "service"
                      ? "Browse services"
                      : "Browse pets"}
                </Link>
              )}
            </section>
          ) : !canCompare ? (
            <section className="listing-comparison-error" role="alert">
              <h2>These selections cannot be compared</h2>
              <p>
                {currentRule.reason ??
                  "Remove listings until the selection contains one compatible type."}
              </p>
              <ListingSelectionList
                selectedListings={selectedListings}
                removeListing={removeListing}
              />
              <BrowseLinks />
            </section>
          ) : !currentLoadState ? (
            <section
              className="listing-comparison-loading"
              role="status"
              aria-label="Loading comparison"
            >
              <span />
              <span />
              <span />
              <p>Loading comparison details…</p>
            </section>
          ) : currentLoadState.status === "error" ? (
            <section className="listing-comparison-error" role="alert">
              <h2>Unable to compare these listings</h2>
              <p>{currentLoadState.message}</p>
              <ListingSelectionList
                selectedListings={selectedListings}
                removeListing={removeListing}
              />
              <div className="listing-comparison-error-actions">
                <Button onClick={() => setRetryCount((count) => count + 1)}>
                  Try again
                </Button>
                {listingType && (
                  <Link
                    className="listing-comparison-browse-one"
                    to={
                      listingType === "product"
                        ? "/merchandise"
                        : listingType === "service"
                          ? "/services"
                          : "/explore-pets"
                    }
                  >
                    Return to browsing
                  </Link>
                )}
              </div>
            </section>
          ) : (
            <>
              <div className="listing-comparison-type">
                <span>Comparing</span>
                <strong>{currentLoadState.model.label}</strong>
              </div>
              <ComparisonTable
                model={currentLoadState.model}
                removeListing={removeListing}
              />
              <Link
                className="listing-comparison-browse-one"
                to={currentLoadState.model.browseUrl}
              >
                {currentLoadState.model.browseLabel}
              </Link>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
