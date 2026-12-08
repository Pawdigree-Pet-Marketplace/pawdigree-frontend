import { useCallback, useEffect, useId, useState } from "react";
import { MapPin, SlidersHorizontal, Store } from "lucide-react";
import Button from "../common/Button";
import Typeahead from "../common/Typeahead";
import {
  SORT_OPTIONS,
  type PetFilters as Filters,
  type SortKey,
  type Suggestion,
  type SuggestionKind,
} from "../../data/pets";
import { fetchPetLocations } from "../../services/petsApi";
import "./PetFilters.css";

/** Stable id for the Browse Pets filter panel. */
export const PET_FILTERS_ID = "pet-filters";

interface PetFiltersProps {
  draft: Filters;
  setDraft: (next: Filters) => void;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  onChange: (next: Filters) => void;
  onClear: () => void;
  error: string;
  canClear: boolean;
  /** Fetches typo-tolerant suggestions for the location and vendor fields. */
  onLoadSuggestions: (
    query: string,
    kinds: SuggestionKind[],
  ) => Promise<Suggestion[]>;
}

/** Inline filter and sort controls; valid edits are sent to the page immediately. */
export default function PetFilters({
  draft,
  setDraft,
  sort,
  onSort,
  onChange,
  onClear,
  error,
  canClear,
  onLoadSuggestions,
}: PetFiltersProps) {
  const uid = useId();
  const [locationInput, setLocationInput] = useState("");
  const [availableLocations, setAvailableLocations] = useState<string[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState("");

  const loadLocations = useCallback(async (showLoading: boolean) => {
    if (showLoading) setLocationsLoading(true);
    setLocationsError("");
    try {
      setAvailableLocations(await fetchPetLocations());
    } catch {
      setLocationsError("Available towns could not load. Please try again.");
    } finally {
      if (showLoading) setLocationsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadLocations(true); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLocations]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadLocations(false);
    };
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [loadLocations]);

  function set<K extends keyof Filters>(key: K, value: Filters[K]) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    onChange(next);
  }

  function addLocation(raw: string) {
    const clean = raw.trim();
    setLocationInput("");
    if (!clean) return;
    if (draft.locations.some((l) => l.toLowerCase() === clean.toLowerCase()))
      return;
    set("locations", [...draft.locations, clean]);
  }

  function toggleLocation(loc: string) {
    setLocationInput("");
    const exists = draft.locations.some(
      (l) => l.toLowerCase() === loc.toLowerCase(),
    );
    set(
      "locations",
      exists
        ? draft.locations.filter((l) => l.toLowerCase() !== loc.toLowerCase())
        : [...draft.locations, loc],
    );
  }

  function changeLocationInput(value: string) {
    const currentLocations = draft.locations;
    const enteredLocations = value
      .split(",")
      .map((location) => location.trim())
      .filter(Boolean);
    const onlyExistingLocations = enteredLocations.every((location) =>
      currentLocations.some(
        (current) => current.toLowerCase() === location.toLowerCase(),
      ),
    );

    if (currentLocations.length > 0 && (value.trim() === "" || onlyExistingLocations)) {
      setLocationInput("");
      set(
        "locations",
        enteredLocations.map(
          (location) =>
            currentLocations.find(
              (current) => current.toLowerCase() === location.toLowerCase(),
            ) ?? location,
        ),
      );
      return;
    }

    if (currentLocations.length > 0) set("locations", []);
    setLocationInput(value);
  }

  function clearAll() {
    setLocationInput("");
    onClear();
  }

  return (
    <div
      id={PET_FILTERS_ID}
      className="pet-filters"
      aria-label="Filter and sort pets"
      role="group"
    >
      <div className="pet-filters__head">
        <h2>
          <SlidersHorizontal size={18} aria-hidden="true" />
          Filters
        </h2>
        {canClear && (
          <Button type="button" variant="ghost" onClick={clearAll}>
            Clear all
          </Button>
        )}
      </div>

      <div className="pet-filters__scroll">
        <div className="pet-filters__group">
          <label className="pet-filters__title" htmlFor={`${uid}-sort`}>
            Sort by
          </label>
          <select
            id={`${uid}-sort`}
            className="pet-filters__select"
            value={sort}
            onChange={(e) => onSort(e.target.value as SortKey)}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pet-filters__group">
          <span className="pet-filters__title" id={`${uid}-type`}>
            Listing type
          </span>
          <div
            className="pet-filters__segment"
            role="group"
            aria-labelledby={`${uid}-type`}
          >
            {(
              [
                ["", "All"],
                ["ADOPTION", "Adoption"],
                ["SALE", "For sale"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={label}
                className={draft.listingType === value ? "is-on" : ""}
                aria-pressed={draft.listingType === value}
                onClick={() => set("listingType", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pet-filters__group">
          <Typeahead
            variant="field"
            label="Location"
            placeholder="Type a town or district"
            value={locationInput || draft.locations.join(", ")}
            onChange={changeLocationInput}
            onPick={(s) => addLocation(s.label)}
            onSubmit={addLocation}
            emptyText={locationInput ? "No matching town. Press Enter to use it anyway." : null}
            loadSuggestions={(q) => onLoadSuggestions(q, ["location"])}
            icon={<MapPin size={16} aria-hidden="true" />}
          />
          <div
            className="pet-filters__popular"
            role="group"
            aria-label="Available pet locations"
          >
            {availableLocations
              .filter(
                (loc) =>
                  !draft.locations.some(
                    (selected) => selected.toLowerCase() === loc.toLowerCase(),
                  ),
              )
              .map((loc) => (
                <button
                  type="button"
                  key={loc}
                  aria-pressed="false"
                  onClick={() => toggleLocation(loc)}
                >
                  {loc}
                </button>
              ))}
          </div>
          {locationsLoading && (
            <p className="pet-filters__hint" role="status">Loading available towns…</p>
          )}
          {locationsError && (
            <div className="pet-filters__location-error" role="alert">
              <span>{locationsError}</span>
              <button type="button" onClick={() => void loadLocations(true)}>Retry</button>
            </div>
          )}
          {!locationsLoading && !locationsError && availableLocations.length === 0 && (
            <p className="pet-filters__hint" role="status">No towns with public pets are available yet.</p>
          )}
        </div>

        <div className="pet-filters__group">
          <Typeahead
            variant="field"
            label="Vendor"
            placeholder="Search by business name"
            value={draft.vendor}
            onChange={(v) => set("vendor", v)}
            onPick={(s) => set("vendor", s.label)}
            loadSuggestions={(q) => onLoadSuggestions(q, ["vendor"])}
            emptyText={null}
            icon={<Store size={16} aria-hidden="true" />}
          />
        </div>

        <div className="pet-filters__group">
          <span className="pet-filters__title" id={`${uid}-gender`}>
            Gender
          </span>
          <div
            className="pet-filters__segment"
            role="group"
            aria-labelledby={`${uid}-gender`}
          >
            {(
              [
                ["", "Any"],
                ["MALE", "Male"],
                ["FEMALE", "Female"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={label}
                className={draft.gender === value ? "is-on" : ""}
                aria-pressed={draft.gender === value}
                onClick={() => set("gender", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="pet-filters__group pet-filters__fieldset">
          <legend className="pet-filters__title">Age (months)</legend>
          <div className="pet-filters__range">
            <input
              className="pet-filters__field"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder="Min"
              aria-label="Minimum age in months"
              value={draft.minAge}
              onChange={(e) => set("minAge", e.target.value)}
            />
            <span aria-hidden="true">to</span>
            <input
              className="pet-filters__field"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder="Max"
              aria-label="Maximum age in months"
              value={draft.maxAge}
              onChange={(e) => set("maxAge", e.target.value)}
            />
          </div>
        </fieldset>

        <fieldset className="pet-filters__group pet-filters__fieldset">
          <legend className="pet-filters__title">Price (UGX)</legend>
          <div className="pet-filters__range">
            <input
              className="pet-filters__field"
              type="number"
              min="0"
              step="1000"
              inputMode="numeric"
              placeholder="Min"
              aria-label="Minimum price in UGX"
              value={draft.minPrice}
              onChange={(e) => set("minPrice", e.target.value)}
            />
            <span aria-hidden="true">to</span>
            <input
              className="pet-filters__field"
              type="number"
              min="0"
              step="1000"
              inputMode="numeric"
              placeholder="Max"
              aria-label="Maximum price in UGX"
              value={draft.maxPrice}
              onChange={(e) => set("maxPrice", e.target.value)}
            />
          </div>
        </fieldset>

        {error && (
          <p className="pet-filters__error" role="alert">
            {error}
          </p>
        )}
      </div>

    </div>
  );
}
