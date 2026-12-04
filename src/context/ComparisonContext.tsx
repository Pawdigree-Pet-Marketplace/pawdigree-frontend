import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  ComparisonListingType,
  PetListingSubtype,
} from "../services/comparisonApi";
import {
  enforceSelectionRules,
  type ComparisonCandidate,
  type SelectedComparisonListing,
  type SelectionRuleResult,
} from "./comparisonSelection";

const COMPARISON_STORAGE_KEY = "pawdigree:comparison";

interface StoredComparison {
  listing_type: ComparisonListingType;
  listing_ids: number[];
  pet_listing_subtype?: PetListingSubtype;
}

interface ComparisonDisplayInfo {
  name: string;
  image?: string;
}

interface ComparisonContextValue {
  selectedListings: SelectedComparisonListing[];
  error: string | null;
  canCompare: boolean;
  addListing: (
    listingType: ComparisonListingType,
    listingId: number,
    petListingSubtype?: PetListingSubtype,
    displayInfo?: ComparisonDisplayInfo,
  ) => boolean;
  removeListing: (listingId: number) => void;
  clearComparison: () => void;
  updateListingDisplayInfo: (
    listingType: ComparisonListingType,
    listingId: number,
    displayInfo: ComparisonDisplayInfo,
  ) => void;
  getSelectedListings: () => SelectedComparisonListing[];
  enforceSelectionRules: (
    candidate?: ComparisonCandidate,
  ) => SelectionRuleResult;
}

const ComparisonContext = createContext<ComparisonContextValue | undefined>(
  undefined,
);

function isListingType(value: unknown): value is ComparisonListingType {
  return value === "product" || value === "service" || value === "pet";
}

function restoreComparison(): SelectedComparisonListing[] {
  const stored = localStorage.getItem(COMPARISON_STORAGE_KEY);
  if (!stored) return [];

  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("listing_type" in parsed) ||
      !("listing_ids" in parsed)
    ) {
      throw new Error("Invalid comparison data.");
    }

    const value = parsed as Partial<StoredComparison>;
    if (
      !isListingType(value.listing_type) ||
      !Array.isArray(value.listing_ids) ||
      value.listing_ids.length > 3 ||
      !value.listing_ids.every(
        (id) => Number.isInteger(id) && Number(id) > 0,
      ) ||
      new Set(value.listing_ids).size !== value.listing_ids.length
    ) {
      throw new Error("Invalid comparison data.");
    }

    if (value.listing_type === "pet") {
      if (
        value.pet_listing_subtype !== "SALE" &&
        value.pet_listing_subtype !== "ADOPTION"
      ) {
        throw new Error("Invalid pet comparison data.");
      }
    } else if (value.pet_listing_subtype !== undefined) {
      throw new Error("Invalid comparison subtype.");
    }

    const listingType = value.listing_type;
    return value.listing_ids.map((listing_id) => {
      if (listingType === "pet") {
        const subtype = value.pet_listing_subtype;
        if (subtype !== "SALE" && subtype !== "ADOPTION") {
          throw new Error("Invalid pet comparison data.");
        }
        return {
          listing_type: listingType,
          listing_id,
          pet_listing_subtype: subtype,
        };
      }

      return { listing_type: listingType, listing_id };
    });
  } catch {
    localStorage.removeItem(COMPARISON_STORAGE_KEY);
    return [];
  }
}

function persistComparison(
  selectedListings: SelectedComparisonListing[],
): void {
  if (selectedListings.length === 0) {
    localStorage.removeItem(COMPARISON_STORAGE_KEY);
    return;
  }

  const first = selectedListings[0];
  if (!first) return;

  const stored: StoredComparison = {
    listing_type: first.listing_type,
    listing_ids: selectedListings.map(({ listing_id }) => listing_id),
    ...(first.listing_type === "pet"
      ? { pet_listing_subtype: first.pet_listing_subtype }
      : {}),
  };

  localStorage.setItem(COMPARISON_STORAGE_KEY, JSON.stringify(stored));
}

export function ComparisonProvider({ children }: { children: ReactNode }) {
  const [selectedListings, setSelectedListings] =
    useState<SelectedComparisonListing[]>(restoreComparison);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    persistComparison(selectedListings);
  }, [selectedListings]);

  const checkSelectionRules = useCallback(
    (candidate?: ComparisonCandidate) =>
      enforceSelectionRules(selectedListings, candidate),
    [selectedListings],
  );

  const addListing = useCallback(
    (
      listingType: ComparisonListingType,
      listingId: number,
      petListingSubtype?: PetListingSubtype,
      displayInfo?: ComparisonDisplayInfo,
    ) => {
      const candidate: ComparisonCandidate = {
        listing_type: listingType,
        listing_id: listingId,
        ...(petListingSubtype ? { pet_listing_subtype: petListingSubtype } : {}),
        ...(displayInfo
          ? {
              display_name: displayInfo.name,
              ...(displayInfo.image
                ? { display_image: displayInfo.image }
                : {}),
            }
          : {}),
      };
      const result = checkSelectionRules(candidate);
      if (!result.allowed) {
        setError(result.reason);
        return false;
      }

      setSelectedListings((current) => [...current, candidate]);
      setError(null);
      return true;
    },
    [checkSelectionRules],
  );

  const removeListing = useCallback((listingId: number) => {
    setSelectedListings((current) =>
      current.filter(({ listing_id }) => listing_id !== listingId),
    );
    setError(null);
  }, []);

  const clearComparison = useCallback(() => {
    setSelectedListings([]);
    setError(null);
  }, []);

  const updateListingDisplayInfo = useCallback(
    (
      listingType: ComparisonListingType,
      listingId: number,
      displayInfo: ComparisonDisplayInfo,
    ) => {
      setSelectedListings((current) => {
        let changed = false;
        const updated = current.map((listing) => {
          if (
            listing.listing_type !== listingType ||
            listing.listing_id !== listingId ||
            (listing.display_name === displayInfo.name &&
              listing.display_image === displayInfo.image)
          ) {
            return listing;
          }

          changed = true;
          return {
            ...listing,
            display_name: displayInfo.name,
            display_image: displayInfo.image,
          };
        });

        return changed ? updated : current;
      });
    },
    [],
  );

  const getSelectedListings = useCallback(
    () => selectedListings.map((listing) => ({ ...listing })),
    [selectedListings],
  );

  const canCompare = checkSelectionRules().allowed;

  return (
    <ComparisonContext.Provider
      value={{
        selectedListings,
        error,
        canCompare,
        addListing,
        removeListing,
        clearComparison,
        updateListingDisplayInfo,
        getSelectedListings,
        enforceSelectionRules: checkSelectionRules,
      }}
    >
      {children}
    </ComparisonContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useComparison(): ComparisonContextValue {
  const context = useContext(ComparisonContext);
  if (!context) {
    throw new Error("useComparison must be used within a ComparisonProvider.");
  }
  return context;
}
