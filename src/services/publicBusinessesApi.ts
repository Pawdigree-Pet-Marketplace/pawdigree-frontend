import type { Business } from "../components/VendorBusinessUpdateForm/VendorBusinessUpdateForm";
import { apiRequest } from "./api";
import { cachedPublicGet } from "./publicGetCache";

export interface PublicBusiness extends Omit<Business, "logo" | "cover_image"> {
  id: string;
  slug: string;
  name: string;
  description: string;
  address: string;
  city_district: string;
  logo?: string | null;
  cover_image?: string | null;
  categories: string[];
}

export function fetchPublicBusinessBySlug(slug: string): Promise<PublicBusiness> {
  const path = `/businesses/public/${encodeURIComponent(slug)}/`;
  return cachedPublicGet(path, () => apiRequest<PublicBusiness>(path));
}

export function fetchPublicBusinessById(id: string): Promise<PublicBusiness> {
  const path = `/businesses/public/${encodeURIComponent(id)}/`;
  return cachedPublicGet(path, () => apiRequest<PublicBusiness>(path));
}
