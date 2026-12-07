import type { PublicPet } from "../data/pets";
import type { Product } from "../data/merchandise";
import { customerAuthenticatedFetch } from "./customerAuthenticatedFetch";

type Kind = "pets" | "products";
type Page<T> = { count: number; next: string | null; results: T[] };

async function request(url: string, init?: RequestInit): Promise<Response> {
  const response = await customerAuthenticatedFetch(url, init);
  if (!response.ok) throw new Error(`Favourites request failed (${response.status}).`);
  return response;
}

export async function fetchFavouriteIds(kind: Kind = "pets"): Promise<number[]> {
  const suffix = kind === "products" ? "products/ids/" : "ids/";
  return (await request(`/api/favourites/${suffix}`)).json() as Promise<number[]>;
}

export async function addFavourite(id: number): Promise<void> {
  await request(`/api/favourites/${id}/`, { method: "PUT" });
}

export async function removeFavourite(id: number): Promise<void> {
  await request(`/api/favourites/${id}/`, { method: "DELETE" });
}

export async function addProductFavourite(id: number): Promise<void> {
  await request(`/api/favourites/products/${id}/`, { method: "PUT" });
}

export async function removeProductFavourite(id: number): Promise<void> {
  await request(`/api/favourites/products/${id}/`, { method: "DELETE" });
}

async function fetchAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  while (true) {
    const result = await (await request(`${path}?page=${page}&page_size=50`)).json() as Page<T>;
    items.push(...result.results);
    if (!result.next) return items;
    page += 1;
  }
}

export const fetchFavouritePets = () => fetchAll<PublicPet>("/api/favourites/");
export const fetchFavouriteProducts = () => fetchAll<Product>("/api/favourites/products/");
