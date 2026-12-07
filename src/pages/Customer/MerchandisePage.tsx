import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  PawPrint,
  Search,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import Button from "../../components/common/Button";
import CommonCtaBanner from "../../components/common/CommonCtaBanner";
import EmptyState from "../../components/common/EmptyState";
import Pagination from "../../components/common/Pagination";
import Reveal from "../../components/common/Reveal";
import MerchFilters from "../../components/merchandise/MerchFilters";
import MerchGrid from "../../components/merchandise/MerchGrid";
import ActiveFilterChips, {
  type ActiveChip,
} from "../../components/pets/ActiveFilterChips";
import {
  MERCH_PAGE_SIZE,
  readMerchQuery,
  writeMerchQuery,
  type MerchCategory,
  type MerchFilterValues,
  type MerchQuery,
  type PagedProducts,
} from "../../data/merchandise";
import {
  fetchMerchCategories,
  fetchProducts,
} from "../../services/publicMerchandiseApi";
import { prefersReducedMotion } from "../../utils/petUtils";
import { useFavourites } from "../../hooks/useFavourites";
import "./MerchandisePage.css";

const EMPTY_PAGE: PagedProducts = { count: 0, results: [] };

export default function MerchandisePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsKey = searchParams.toString();
  const query = useMemo(
    () => readMerchQuery(new URLSearchParams(paramsKey)),
    [paramsKey],
  );

  const [result, setResult] = useState<{
    key: string;
    data?: PagedProducts;
  } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [categories, setCategories] = useState<MerchCategory[]>([]);
  const { productIds, toggleProduct } = useFavourites();
  const [favouriteError, setFavouriteError] = useState("");
  const resultsRef = useRef<HTMLElement>(null);

  const queryKey = `${paramsKey}#${reloadKey}`;

  const updateQuery = useCallback(
    (patch: Partial<MerchQuery>, opts?: { scroll?: boolean }) => {
      setSearchParams(writeMerchQuery({ ...query, page: 1, ...patch }));
      if (opts?.scroll) {
        requestAnimationFrame(() => {
          resultsRef.current?.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "start",
          });
        });
      }
    },
    [query, setSearchParams],
  );

  /* fetch the page of products whenever the query changes */
  useEffect(() => {
    let cancelled = false;
    fetchProducts(query)
      .then((res) => {
        if (cancelled) return;
        const pages = Math.max(1, Math.ceil(res.count / MERCH_PAGE_SIZE));
        if (query.page > pages) {
          // the URL asked for a page that does not exist: go to the last one
          setSearchParams(writeMerchQuery({ ...query, page: pages }), {
            replace: true,
          });
          return;
        }
        setResult({ key: queryKey, data: res });
      })
      .catch(() => {
        if (!cancelled) setResult({ key: queryKey });
      });
    return () => {
      cancelled = true;
    };
  }, [query, queryKey, setSearchParams]);

  /* categories for the filter: fetched once, a failure just hides the field */
  useEffect(() => {
    let cancelled = false;
    fetchMerchCategories()
      .then((res) => !cancelled && setCategories(res))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // "loading" is derived: the stored answer is not for the current query yet
  const answered = result?.key === queryKey;
  const status: "loading" | "ready" | "error" = !answered
    ? "loading"
    : result.data
      ? "ready"
      : "error";
  const data: PagedProducts = (answered && result.data) || EMPTY_PAGE;
  const totalPages = Math.max(1, Math.ceil(data.count / MERCH_PAGE_SIZE));

  /* active filter chips */
  const chips = useMemo<ActiveChip[]>(() => {
    const list: ActiveChip[] = [];
    if (query.search)
      list.push({ id: "search", label: `“${query.search}”`, isSearch: true });
    if (query.category) {
      const name = categories.find(
        (c) => String(c.id) === query.category,
      )?.name;
      list.push({ id: "category", label: name ?? "Category" });
    }
    if (query.vendor)
      list.push({ id: "vendor", label: `Vendor: ${query.vendor}` });
    if (query.inStock) list.push({ id: "stock", label: "In stock only" });
    if (query.minPrice || query.maxPrice)
      list.push({
        id: "price",
        label: `UGX ${query.minPrice || "0"}–${query.maxPrice || "any"}`,
      });
    return list;
  }, [query, categories]);

  const hasCriteria = chips.length > 0;
  const hasFilters = Boolean(
    query.category ||
      query.vendor ||
      query.minPrice ||
      query.maxPrice ||
      query.inStock ||
      query.sort !== "newest",
  );

  function removeChip(id: string) {
    if (id === "search") updateQuery({ search: "" });
    else if (id === "category") updateQuery({ category: "" });
    else if (id === "vendor") updateQuery({ vendor: "" });
    else if (id === "stock") updateQuery({ inStock: false });
    else if (id === "price") updateQuery({ minPrice: "", maxPrice: "" });
  }

  function clearAll() {
    setSearchParams({});
  }

  function clearFilters() {
    updateQuery({
      category: "",
      vendor: "",
      minPrice: "",
      maxPrice: "",
      inStock: false,
      sort: "newest",
    });
  }

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("search");
    updateQuery({ search: String(value ?? "").trim() }, { scroll: true });
  }

  function updateFilters(values: MerchFilterValues) {
    updateQuery({ ...values });
  }

  function goToPage(next: number) {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setSearchParams(writeMerchQuery({ ...query, page: clamped }));
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  async function handleFavouriteToggle(id: number) {
    setFavouriteError("");
    try { await toggleProduct(id); }
    catch { setFavouriteError("We couldn’t update that favourite. Please try again."); }
  }

  const from = data.count === 0 ? 0 : (query.page - 1) * MERCH_PAGE_SIZE + 1;
  const to = data.count === 0 ? 0 : from + data.results.length - 1;

  return (
    <main className="mp-page">
      <div className="mp-container">
        <header className="mp-hero">
          <div className="mp-hero-decor" aria-hidden="true">
            <PawPrint className="mp-decor mp-decor-paw" size={34} />
            <Sparkles className="mp-decor mp-decor-sparkle" size={22} />
          </div>

          <p className="mp-eyebrow">Everything for your pet</p>
          <h1>Pet Merchandise</h1>
          <p className="mp-hero-sub">
            Products from verified vendors across Uganda.
          </p>

          {/* Remount the form so it follows cleared or removed search terms. */}
          <form
            key={query.search}
            className="mp-search"
            role="search"
            onSubmit={handleSearchSubmit}
          >
            <Search size={22} aria-hidden="true" />
            <input
              name="search"
              type="search"
              aria-label="Search merchandise"
              placeholder="Search products by name…"
              defaultValue={query.search}
            />
            <button type="submit" aria-label="Search merchandise">
              <ArrowRight size={21} aria-hidden="true" />
            </button>
          </form>

          <MerchFilters
            applied={query}
            categories={categories}
            onChange={updateFilters}
            onClear={clearFilters}
            canClear={hasFilters}
          />
        </header>
      </div>

      <section
        className="mp-container mp-results"
        ref={resultsRef}
        aria-labelledby="mp-results-title"
      >
        <div className="mp-results-main">
            <div className="mp-results-head">
              <div>
                <h2 id="mp-results-title">
                  {hasCriteria ? "Matching products" : "All products"}
                </h2>
                <p className="mp-results-count" aria-live="polite">
                  {status === "loading"
                    ? "Finding products…"
                    : data.count === 0
                      ? "No products found"
                      : `Showing ${from}–${to} of ${data.count.toLocaleString("en-UG")} products`}
                </p>
              </div>
            </div>

            <ActiveFilterChips
              chips={chips}
              onRemove={removeChip}
              onClearAll={clearAll}
            />

            {favouriteError && <p role="alert">{favouriteError}</p>}
            {status === "loading" ? (
              <MerchGrid
                products={[]}
                loading
                skeletonCount={MERCH_PAGE_SIZE}
              />
            ) : status === "error" ? (
              <EmptyState
                role="alert"
                icon={<ShoppingBag size={34} />}
                title="We couldn’t load the products"
                text="Something went wrong on our side. Please try again."
              >
                <Button onClick={() => setReloadKey((k) => k + 1)}>
                  Try again
                </Button>
              </EmptyState>
            ) : data.results.length === 0 ? (
              <EmptyState
                icon={<ShoppingBag size={34} />}
                title={
                  hasCriteria
                    ? "No products match these filters"
                    : "No products listed yet"
                }
                text={
                  hasCriteria
                    ? "Try removing a filter, or check the spelling of your search."
                    : "Vendors add new products every day. Check back soon."
                }
              >
                {hasCriteria && (
                  <Button onClick={clearAll}>Clear search and filters</Button>
                )}
              </EmptyState>
            ) : (
              <MerchGrid
                key={`${query.page}-${query.sort}`}
                products={data.results}
                favouriteIds={productIds}
                onToggleFavourite={handleFavouriteToggle}
              />
            )}

            {status === "ready" && (
              <Pagination
                page={query.page}
                totalPages={totalPages}
                onChange={goToPage}
              />
            )}
        </div>
      </section>

      <Reveal className="mp-container mp-section">
        <CommonCtaBanner
          eyebrow="For pet businesses"
          title="Sell your pet products on Pawdigree"
          text="Become a Pawdigree vendor and reach pet owners across Uganda."
          href="/vendor"
          actionLabel="Become a vendor"
        />
      </Reveal>
    </main>
  );
}
