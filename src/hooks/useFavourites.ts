import { useCallback, useSyncExternalStore } from "react";
import {
  addFavourite,
  addProductFavourite,
  fetchFavouriteIds,
  removeFavourite,
  removeProductFavourite,
} from "../services/favouritesApi";
import {
  AUTH_SESSION_CHANGE_EVENT,
  getSessionRole,
  getSessionToken,
} from "../services/auth/authStorage";

const PET_KEY = "pawdigree:favourites";
const PRODUCT_KEY = "pawdigree:merchandise-favourites";
type FavouriteSnapshot = { pets: number[]; products: number[]; error: string; syncing: boolean };

function readIds(key: string): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id): id is number => Number.isInteger(id) && id > 0))] : [];
  } catch {
    return [];
  }
}

function writeIds(key: string, ids: number[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* Keep the in-memory state available. */ }
}

let snapshot: FavouriteSnapshot = { pets: readIds(PET_KEY), products: readIds(PRODUCT_KEY), error: "", syncing: false };
const listeners = new Set<() => void>();
let started = false;
let syncInFlight: Promise<void> | null = null;
const completedMigrations = new Set<string>();

function publish(next: FavouriteSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

async function syncForSession() {
  if (syncInFlight) return syncInFlight;
  publish({ ...snapshot, syncing: true });
  syncInFlight = (async () => {
    const token = getSessionToken();
    if (getSessionRole() !== "CUSTOMER" || !token) {
      const pets = readIds(PET_KEY);
      const products = readIds(PRODUCT_KEY);
      publish({ pets, products, error: "", syncing: true });
      return;
    }

    let syncError = "";
    const guestPets = readIds(PET_KEY);
    const guestProducts = readIds(PRODUCT_KEY);
    const migrationKey = `${token}:${guestPets.join(",")}:${guestProducts.join(",")}`;
    if ((guestPets.length || guestProducts.length) && !completedMigrations.has(migrationKey)) {
      try {
        for (const id of guestPets) await addFavourite(id);
        for (const id of guestProducts) await addProductFavourite(id);
        const remainingPets = readIds(PET_KEY).filter((id) => !guestPets.includes(id));
        const remainingProducts = readIds(PRODUCT_KEY).filter((id) => !guestProducts.includes(id));
        if (remainingPets.length) writeIds(PET_KEY, remainingPets); else localStorage.removeItem(PET_KEY);
        if (remainingProducts.length) writeIds(PRODUCT_KEY, remainingProducts); else localStorage.removeItem(PRODUCT_KEY);
        completedMigrations.add(migrationKey);
      } catch {
        syncError = "Some saved items could not be synced. They are still saved on this device; try again.";
      }
    }

    try {
      const [pets, products] = await Promise.all([fetchFavouriteIds(), fetchFavouriteIds("products")]);
      const localPets = readIds(PET_KEY);
      const localProducts = readIds(PRODUCT_KEY);
      publish({ pets: [...new Set([...pets, ...localPets])], products: [...new Set([...products, ...localProducts])], error: syncError, syncing: true });
    } catch {
      publish({ ...snapshot, error: syncError || "Could not load your saved items. Please try again.", syncing: true });
    }
  })().finally(() => { syncInFlight = null; publish({ ...snapshot, syncing: false }); });
  return syncInFlight;
}

function start() {
  if (started) return;
  started = true;
  window.addEventListener(AUTH_SESSION_CHANGE_EVENT, () => { void syncForSession(); });
  window.addEventListener("storage", (event) => {
    if (event.key === PET_KEY || event.key === PRODUCT_KEY) void syncForSession();
  });
  void syncForSession();
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFavourites() {
  const state = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);

  const togglePet = useCallback(async (id: number) => {
    const removing = snapshot.pets.includes(id);
    if (getSessionRole() === "CUSTOMER" && getSessionToken()) {
      if (removing) await removeFavourite(id); else await addFavourite(id);
      const pets = removing ? snapshot.pets.filter((item) => item !== id) : [...snapshot.pets, id];
      if (removing) {
        const remaining = readIds(PET_KEY).filter((item) => item !== id);
        if (remaining.length) writeIds(PET_KEY, remaining); else localStorage.removeItem(PET_KEY);
      }
      publish({ ...snapshot, pets, error: "" });
      return;
    }
    const pets = removing ? snapshot.pets.filter((item) => item !== id) : [...snapshot.pets, id];
    writeIds(PET_KEY, pets);
    publish({ ...snapshot, pets, error: "" });
  }, []);

  const toggleProduct = useCallback(async (id: number) => {
    const removing = snapshot.products.includes(id);
    if (getSessionRole() === "CUSTOMER" && getSessionToken()) {
      if (removing) await removeProductFavourite(id); else await addProductFavourite(id);
      const products = removing ? snapshot.products.filter((item) => item !== id) : [...snapshot.products, id];
      if (removing) {
        const remaining = readIds(PRODUCT_KEY).filter((item) => item !== id);
        if (remaining.length) writeIds(PRODUCT_KEY, remaining); else localStorage.removeItem(PRODUCT_KEY);
      }
      publish({ ...snapshot, products, error: "" });
      return;
    }
    const products = removing ? snapshot.products.filter((item) => item !== id) : [...snapshot.products, id];
    writeIds(PRODUCT_KEY, products);
    publish({ ...snapshot, products, error: "" });
  }, []);

  return {
    ids: state.pets,
    productIds: state.products,
    error: state.error,
    syncing: state.syncing,
    toggle: togglePet,
    toggleProduct,
    refresh: syncForSession,
  };
}
