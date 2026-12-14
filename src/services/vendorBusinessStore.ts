import { createContext, useContext, useEffect, useMemo, useState } from "react";
import API_BASE_URL from "./api";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";

export interface VendorBusiness {
  id: string;
  name: string;
  description?: string;
  contact?: string;
  email?: string;
  address?: string;
  city_district?: string;
  business_hours?: Record<string, unknown>;
  business_type?: string | null;
  verification_status?: string;
  is_active?: boolean;
  logo?: string | null;
  cover_image?: string | null;
  [key: string]: unknown;
}

/** Maps the vendor business API's canonical `name` and `business_type` fields. */
export function mapVendorBusinesses(value: unknown): VendorBusiness[] {
  const records = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { results?: unknown }).results)
      ? (value as { results: unknown[] }).results
      : [];
  return records.flatMap((record): VendorBusiness[] => {
    if (!record || typeof record !== "object") return [];
    const data = record as Record<string, unknown>;
    if (data.id === undefined || data.id === null) return [];
    return [{
      ...data,
      id: String(data.id),
      name: typeof data.name === "string" ? data.name.trim() : "",
      business_type: typeof data.business_type === "string" ? data.business_type : null,
    } as VendorBusiness];
  });
}

type ContextValue = { business: VendorBusiness };
export const VendorBusinessContext = createContext<ContextValue | null>(null);

export function useVendorBusiness(): VendorBusiness | null {
  return useContext(VendorBusinessContext)?.business ?? null;
}

export function useVendorBusinesses() {
  const [businesses, setBusinesses] = useState<VendorBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    vendorAuthenticatedFetch(`${API_BASE_URL}/api/businesses/`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load your businesses.");
        const data: unknown = await response.json();
        const list = mapVendorBusinesses(data);
        if (!cancelled) setBusinesses(list);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load your businesses.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return useMemo(() => ({ businesses, loading, error }), [businesses, loading, error]);
}
