import { useEffect, useId, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import Button from "../common/Button";
import { useComparison } from "../../context/ComparisonContext";
import type {
  ComparisonListingType,
  PetListingSubtype,
} from "../../services/comparisonApi";
import "./DetailComparisonButton.css";

interface DetailComparisonButtonProps {
  listingType: ComparisonListingType;
  listingId: number;
  listingName: string;
  listingImage?: string;
  petListingSubtype?: PetListingSubtype;
  className?: string;
}

export default function DetailComparisonButton({
  listingType,
  listingId,
  listingName,
  listingImage,
  petListingSubtype,
  className,
}: DetailComparisonButtonProps) {
  const {
    addListing,
    enforceSelectionRules,
    removeListing,
    selectedListings,
    updateListingDisplayInfo,
  } = useComparison();
  const feedbackId = useId();
  const [error, setError] = useState<string | null>(null);
  const selected = selectedListings.some(
    (listing) =>
      listing.listing_type === listingType &&
      listing.listing_id === listingId,
  );

  useEffect(() => {
    if (selected) {
      updateListingDisplayInfo(listingType, listingId, {
        name: listingName,
        image: listingImage,
      });
    }
  }, [
    listingId,
    listingImage,
    listingName,
    listingType,
    selected,
    updateListingDisplayInfo,
  ]);

  function handleClick() {
    setError(null);
    if (selected) {
      removeListing(listingId);
      return;
    }

    const candidate = {
      listing_type: listingType,
      listing_id: listingId,
      ...(petListingSubtype ? { pet_listing_subtype: petListingSubtype } : {}),
    };
    const result = enforceSelectionRules(candidate);
    if (
      !addListing(listingType, listingId, petListingSubtype, {
        name: listingName,
        image: listingImage,
      })
    ) {
      setError(result.reason ?? "This listing could not be compared.");
    }
  }

  return (
    <div className="detail-comparison-action">
      <Button
        variant="primary"
        className={`detail-comparison-button ${className ?? ""}`.trim()}
        aria-label={
          selected
            ? `Remove ${listingName} from comparison`
            : `Add ${listingName} to comparison`
        }
        aria-pressed={selected}
        aria-describedby={error ? feedbackId : undefined}
        onClick={handleClick}
      >
        <ArrowLeftRight size={18} aria-hidden="true" />
        <span>
          {selected ? "Remove from Comparison" : "Add to Comparison"}
        </span>
      </Button>
      {error && (
        <p
          id={feedbackId}
          className="detail-comparison-action__feedback"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
