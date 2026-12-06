import type {
  ComparisonListingType,
  PetListingSubtype,
} from "../services/comparisonApi";

export interface SelectedComparisonListing {
  listing_type: ComparisonListingType;
  listing_id: number;
  pet_listing_subtype?: PetListingSubtype;
  display_name?: string;
  display_image?: string;
}

export interface ComparisonCandidate {
  listing_type: ComparisonListingType;
  listing_id: number;
  pet_listing_subtype?: PetListingSubtype;
  display_name?: string;
  display_image?: string;
}

export interface SelectionRuleResult {
  allowed: boolean;
  reason: string | null;
}

function isPetSubtype(value: unknown): value is PetListingSubtype {
  return value === "SALE" || value === "ADOPTION";
}

export function enforceSelectionRules(
  selectedListings: readonly SelectedComparisonListing[],
  candidate?: ComparisonCandidate,
): SelectionRuleResult {
  if (selectedListings.length > 3) {
    return { allowed: false, reason: "You can compare up to 3 listings." };
  }

  if (candidate) {
    if (!Number.isInteger(candidate.listing_id) || candidate.listing_id < 1) {
      return { allowed: false, reason: "This listing cannot be compared." };
    }

    if (
      candidate.listing_type !== "pet" &&
      candidate.pet_listing_subtype !== undefined
    ) {
      return { allowed: false, reason: "This listing cannot be compared." };
    }

    if (
      candidate.listing_type === "pet" &&
      !isPetSubtype(candidate.pet_listing_subtype)
    ) {
      return {
        allowed: false,
        reason: "Pet listing type is unavailable for comparison.",
      };
    }

    if (
      selectedListings.some(
        ({ listing_type }) => listing_type !== candidate.listing_type,
      )
    ) {
      return {
        allowed: false,
        reason: "Compare listings of the same type together.",
      };
    }

    if (
      selectedListings.some(
        ({ listing_id }) => listing_id === candidate.listing_id,
      )
    ) {
      return { allowed: false, reason: "This listing is already selected." };
    }

    if (selectedListings.length >= 3) {
      return { allowed: false, reason: "You can compare up to 3 listings." };
    }

    if (
      candidate.listing_type === "pet" &&
      selectedListings.some(
        ({ pet_listing_subtype }) =>
          pet_listing_subtype !== candidate.pet_listing_subtype,
      )
    ) {
      return {
        allowed: false,
        reason: "Sale and adoption pets cannot be compared together.",
      };
    }

    return { allowed: true, reason: null };
  }

  if (selectedListings.length < 2) {
    return {
      allowed: false,
      reason: "Select at least 2 listings to compare.",
    };
  }

  return { allowed: true, reason: null };
}
