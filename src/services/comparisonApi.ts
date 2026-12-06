import { apiRequest } from "./api";

export type ComparisonListingType = "product" | "service" | "pet";
export type PetListingSubtype = "SALE" | "ADOPTION";

export interface ComparisonRequest {
  listing_type: ComparisonListingType;
  listing_ids: number[];
}

export interface ComparisonProduct {
  id: number;
  name: string;
  price: string | number | null;
  category: number | null;
  category_name: string | null;
  business: number | string | null;
  business_name: string | null;
  is_available: boolean;
  main_image: string | null;
  description: string | null;
  images: { id: number; image: string; alt_text: string }[];
  average_rating: number;
  review_count: number;
}

export interface ComparisonService {
  service_id: number;
  name: string;
  service_type: string;
  description: string;
  price: string | number | null;
  duration: number;
  availability_status: string;
  category_name: string;
  business_name: string;
  city_district: string;
  image: string | null;
  average_rating: number;
  review_count: number;
}

export interface ComparisonPet {
  pet_id: number;
  business: number | string | null;
  business_name: string;
  listing_type: PetListingSubtype;
  name: string;
  species: string;
  breed: string | null;
  age: number;
  gender: string;
  size: string | null;
  description: string | null;
  price: string | number | null;
  adoption_status: string | null;
  images: { image_id?: number; image?: string | null; is_primary?: boolean }[];
  created_at: string;
  average_rating: number;
  review_count: number;
  city_district: string;
}

export type ComparisonResult =
  | ComparisonProduct
  | ComparisonService
  | ComparisonPet;

export interface ComparisonResponse {
  listing_type: ComparisonListingType;
  results: ComparisonResult[];
}

export function compareListings(
  listingType: ComparisonListingType,
  listingIds: number[],
): Promise<ComparisonResponse> {
  const body: ComparisonRequest = {
    listing_type: listingType,
    listing_ids: listingIds,
  };

  return apiRequest<ComparisonResponse>("/comparisons/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}
