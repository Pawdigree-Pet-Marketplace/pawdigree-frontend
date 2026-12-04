import { useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import Button from "../common/Button";
import {
  MERCH_SORT_OPTIONS,
  type MerchCategory,
  type MerchFilterValues,
  type MerchSort,
} from "../../data/merchandise";
import "./MerchFilters.css";

/** Keeps only the filter fields (the page passes the whole query, which also has page and search). */
function pickFilterValues(v: MerchFilterValues): MerchFilterValues {
  return {
    category: v.category,
    vendor: v.vendor,
    minPrice: v.minPrice,
    maxPrice: v.maxPrice,
    inStock: v.inStock,
    sort: v.sort,
  };
}

interface MerchFiltersProps {
  /** The filters currently applied. */
  applied: MerchFilterValues;
  categories: MerchCategory[];
  onChange: (values: MerchFilterValues) => void;
  onClear: () => void;
  canClear: boolean;
}

/** Filters and sort, applying each valid change immediately. */
export default function MerchFilters({
  applied,
  categories,
  onChange,
  onClear,
  canClear,
}: MerchFiltersProps) {
  const uid = useId();
  const [draft, setDraft] = useState<MerchFilterValues>(() =>
    pickFilterValues(applied),
  );
  const [error, setError] = useState("");
  const [vendorFocused, setVendorFocused] = useState(false);
  const [previousApplied, setPreviousApplied] = useState(applied);
  const hasDraftFilters = Boolean(
    draft.category ||
      draft.vendor ||
      draft.minPrice ||
      draft.maxPrice ||
      draft.inStock ||
      draft.sort !== "newest",
  );
  const showClear = canClear || hasDraftFilters;

  if (applied !== previousApplied) {
    const next = pickFilterValues(applied);

    if (vendorFocused) {
      next.vendor = draft.vendor;
    }

    setDraft(next);
    setError("");
    setPreviousApplied(applied);
  }

  function update<K extends keyof MerchFilterValues>(
    key: K,
    value: MerchFilterValues[K],
  ) {
    if (Object.is(draft[key], value)) return;

    const next = { ...draft, [key]: value };
    setDraft(next);
    if (
      [next.minPrice, next.maxPrice].some(
        (v) => v !== "" && !/^\d+$/.test(v),
      )
    ) {
      setError("Enter prices as whole numbers.");
      return;
    }
    if (
      next.minPrice !== "" &&
      next.maxPrice !== "" &&
      Number(next.minPrice) > Number(next.maxPrice)
    ) {
      setError("Minimum price must be less than or equal to maximum price.");
      return;
    }
    setError("");
    onChange({ ...next, vendor: next.vendor.trim() });
  }

  function clearFilters() {
    setDraft(pickFilterValues(applied));
    setError("");
    onClear();
  }

  return (
    <div
      className="merch-filters merch-filters--inline"
      role="group"
      aria-label="Filter and sort merchandise"
    >
      <div className="merch-filters__head">
        <h2>
          <SlidersHorizontal size={18} aria-hidden="true" />
          Filter products
        </h2>

        {showClear && (
          <Button
            type="button"
            variant="ghost"
            className="merch-filters__clear"
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        )}
      </div>

      <div className="merch-filters__scroll">
        <div className="merch-filters__group">
          <label className="merch-filters__title" htmlFor={`${uid}-sort`}>
            Sort by
          </label>
          <select
            id={`${uid}-sort`}
            className="merch-filters__field"
            value={draft.sort}
            onChange={(e) => update("sort", e.target.value as MerchSort)}
          >
            {MERCH_SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <div className="merch-filters__group">
          <span className="merch-filters__title" id={`${uid}-stock`}>
            Availability
          </span>
          <div
            className="merch-filters__segment"
            role="group"
            aria-labelledby={`${uid}-stock`}
          >
            {(
              [
                [false, "All"],
                [true, "In stock"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={label}
                className={draft.inStock === value ? "is-on" : ""}
                aria-pressed={draft.inStock === value}
                onClick={() => update("inStock", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {categories.length > 0 && (
          <div className="merch-filters__group">
            <label className="merch-filters__title" htmlFor={`${uid}-category`}>
              Category
            </label>
            <select
              id={`${uid}-category`}
              className="merch-filters__field"
              value={draft.category}
              onChange={(e) => update("category", e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="merch-filters__group">
          <label className="merch-filters__title" htmlFor={`${uid}-vendor`}>
            Vendor
          </label>
          <input
            id={`${uid}-vendor`}
            className="merch-filters__field"
            type="text"
            autoComplete="off"
            placeholder="Search by business name"
            value={draft.vendor}
            onFocus={() => setVendorFocused(true)}
            onBlur={() => setVendorFocused(false)}
            onChange={(e) => update("vendor", e.target.value)}
          />
        </div>

        <fieldset className="merch-filters__group merch-filters__fieldset">
          <legend className="merch-filters__title">Price (UGX)</legend>
          <div className="merch-filters__range">
            <input
              className="merch-filters__field"
              type="number"
              min="0"
              step="1000"
              inputMode="numeric"
              placeholder="Min"
              aria-label="Minimum price in UGX"
              value={draft.minPrice}
              onChange={(e) => update("minPrice", e.target.value)}
            />
            <span aria-hidden="true">to</span>
            <input
              className="merch-filters__field"
              type="number"
              min="0"
              step="1000"
              inputMode="numeric"
              placeholder="Max"
              aria-label="Maximum price in UGX"
              value={draft.maxPrice}
              onChange={(e) => update("maxPrice", e.target.value)}
            />
          </div>
        </fieldset>

        {error && (
          <p className="merch-filters__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
