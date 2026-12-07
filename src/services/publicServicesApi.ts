
import { apiRequest } from "./api";
import { cachedPublicGet } from "./publicGetCache";
import { getCategories } from "./categoryService";
import {
  SERVICE_PAGE_SIZE,
  type PagedServices,
  type Service,
} from "../data/services";

export interface ServiceQuery {
  search: string;
  category: string;
  cityDistrict: string;
  minPrice: string;
  maxPrice: string;
  page: number;
}

export async function fetchServices(
  query: ServiceQuery,
): Promise<PagedServices> {
  const params = new URLSearchParams({
    page: String(query.page),
    page_size: String(SERVICE_PAGE_SIZE),
  });

  if (query.search.trim()) params.set("search", query.search.trim());
  if (query.category) params.set("category", query.category);
  if (query.cityDistrict.trim()) {
    params.set("city_district", query.cityDistrict.trim());
  }
  if (query.minPrice) params.set("min_price", query.minPrice);
  if (query.maxPrice) params.set("max_price", query.maxPrice);

  const path = `/services/public/?${params.toString()}`;
  return cachedPublicGet(path, () => apiRequest<PagedServices>(path));
}

export async function fetchServiceById(
  id: number | string,
): Promise<Service> {
  const path = `/services/public/${id}/`;
  return cachedPublicGet(path, () => apiRequest<Service>(path));
}

export { getCategories };
export type { Service };
