import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search, Store } from "lucide-react";
import API_BASE_URL from "../../services/api";
import { cachedPublicGet } from "../../services/publicGetCache";
import "./CustomerVendorsPage.css";

type PublicVendor = {
  id: number | string;
  slug?: string;
  name: string;
  description?: string | null;
  address?: string | null;
  city_district?: string | null;
  logo?: string | null;
  cover_image?: string | null;
  categories?: string[];
};

function readVendors(data: unknown): PublicVendor[] {
  const rows = Array.isArray(data)
    ? data
    : (data as { results?: unknown } | null)?.results;
  if (!Array.isArray(rows)) return [];
  return rows.filter(
    (row): row is PublicVendor =>
      !!row &&
      (typeof row.id === "number" || typeof row.id === "string") &&
      typeof row.name === "string",
  );
}

function imageUrl(path?: string | null) {
  if (!path) return undefined;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

function CustomerVendorsPage() {
  const [result, setResult] = useState<{
    retryKey: number;
    vendors: PublicVendor[] | null;
    error: string;
  }>({ retryKey: -1, vendors: null, error: "" });
  const [query, setQuery] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const loading = result.retryKey !== retryKey;
  const error = result.retryKey === retryKey ? result.error : "";

  useEffect(() => {
    let cancelled = false;
    void cachedPublicGet("businesses:public:list", async () => {
      const response = await fetch(`${API_BASE_URL}/api/businesses/public/`, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`We couldn't load vendors (HTTP ${response.status}). Please try again.`);
      return readVendors(await response.json());
    })
      .then((data) => {
        if (!cancelled) setResult({ retryKey, vendors: data, error: "" });
      })
      .catch((cause) => {
        if (!cancelled) {
          setResult({
            retryKey,
            vendors: null,
            error: cause instanceof Error ? cause.message : "We couldn't load vendors. Please try again.",
          });
        }
      });
    return () => { cancelled = true; };
  }, [retryKey]);

  const visibleVendors = useMemo(() => {
    const vendors = result.vendors ?? [];
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return vendors;
    return vendors.filter((vendor) =>
      [
        vendor.name,
        vendor.description,
        vendor.city_district,
        vendor.address,
        ...(vendor.categories ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
    );
  }, [result.vendors, query]);

  return (
    <div className="vendors-shell">
      <main className="vendors-page">
        <section className="vendors-intro">
          <div className="vendors-intro-decor" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <span className="vendors-eyebrow">
            <Store size={16} /> PAWDIGREE MARKETPLACE
          </span>
          <h1>Meet our vendors</h1>
          <p>Find trusted pet businesses and the people who care for them.</p>
        </section>
        <section className="vendors-results" aria-label="Vendor directory">
          <label className="vendors-search">
            <Search size={20} aria-hidden="true" />
            <span className="visually-hidden">Search vendors</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by name, category, or location"
            />
          </label>
          <div aria-live="polite">
          {!loading && !error && (
            <p className="vendors-count">
              {visibleVendors.length}{" "}
              {visibleVendors.length === 1 ? "vendor" : "vendors"}
            </p>
          )}
          {loading ? (
            <div className="vendors-grid" aria-label="Loading vendors">
              {Array.from({ length: 6 }, (_, index) => (
                <div className="vendor-skeleton" key={index} />
              ))}
            </div>
          ) : error ? (
            <div className="vendors-state" role="alert">
              <h2>Vendors are unavailable</h2>
              <p>{error}</p>
              <button onClick={() => setRetryKey((key) => key + 1)}>
                Try again
              </button>
            </div>
          ) : visibleVendors.length === 0 ? (
            <div className="vendors-state">
              <h2>{query.trim() ? "No matching vendors" : "No vendors yet"}</h2>
              <p>
                {query.trim()
                  ? "Try another name, category, or location."
                  : "Check back soon to discover businesses on Pawdigree."}
              </p>
            </div>
          ) : (
            <div className="vendors-grid">
              {visibleVendors.map((vendor) => (
                <Link
                  className="vendor-card"
                  to={`/vendors/${encodeURIComponent(vendor.slug || String(vendor.id))}`}
                  key={vendor.id}
                >
                  <div className="vendor-card-cover">
                    {vendor.cover_image && (
                      <img
                        src={imageUrl(vendor.cover_image)}
                        alt=""
                        loading="lazy"
                      />
                    )}
                  </div>
                  <div className="vendor-card-body">
                    <div className="vendor-card-logo">
                      {vendor.logo ? (
                        <img
                          src={imageUrl(vendor.logo)}
                          alt={`${vendor.name} logo`}
                          loading="lazy"
                        />
                      ) : (
                        <Store size={25} aria-hidden="true" />
                      )}
                    </div>
                    <h2>{vendor.name}</h2>
                    {(vendor.city_district || vendor.address) && (
                      <p className="vendor-location">
                        <MapPin size={15} />
                        {vendor.city_district || vendor.address}
                      </p>
                    )}
                    {vendor.categories && vendor.categories.length > 0 && (
                      <ul className="vendor-categories">
                        {vendor.categories.slice(0, 3).map((category) => (
                          <li key={category}>{category}</li>
                        ))}
                      </ul>
                    )}
                    {vendor.description && (
                      <p className="vendor-description">{vendor.description}</p>
                    )}
                    <span className="vendor-card-link">
                      View vendor profile <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default CustomerVendorsPage;
