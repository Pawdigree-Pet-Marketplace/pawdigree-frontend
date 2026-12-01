import type { Business } from "../components/VendorBusinessUpdateForm/VendorBusinessUpdateForm";
import { apiRequest } from "./api";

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
  return apiRequest<PublicBusiness>(`/businesses/public/${encodeURIComponent(slug)}/`);
}

export function fetchPublicBusinessById(id: string): Promise<PublicBusiness> {
  return apiRequest<PublicBusiness>(`/businesses/public/${encodeURIComponent(id)}/`);
}
