import { useEffect, useState } from "react";
import { Heart, PawPrint, ShoppingBag, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Reveal from "../../components/common/Reveal";
import MerchGrid from "../../components/merchandise/MerchGrid";
import PetGrid from "../../components/pets/PetGrid";
import useSession from "../../hooks/useSession";
import { useFavourites } from "../../hooks/useFavourites";
import type { PublicPet } from "../../data/pets";
import type { Product } from "../../data/merchandise";
import { fetchPet } from "../../services/petsApi";
import { fetchProduct } from "../../services/publicMerchandiseApi";
import { fetchFavouritePets, fetchFavouriteProducts } from "../../services/favouritesApi";
import "./CustomerFavouritesPage.css";

type LoadState<T> = { key: string; status: "loading" } | { key: string; status: "ready"; items: T[] } | { key: string; status: "error" };

export default function CustomerFavouritesPage() {
  const isCustomer = useSession("CUSTOMER");
  const { ids, productIds, error: syncError, syncing, toggle, toggleProduct, refresh } = useFavourites();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"pets" | "products">("pets");
  const [pets, setPets] = useState<LoadState<PublicPet>>({ key: "", status: "loading" });
  const [products, setProducts] = useState<LoadState<Product>>({ key: "", status: "loading" });
  const [retryKey, setRetryKey] = useState(0);
  const [actionError, setActionError] = useState("");
  const petKey = ids.join(",");
  const productKey = productIds.join(",");
  const petRequestKey = `${isCustomer ? "customer" : "guest"}:${petKey}`;
  const productRequestKey = `${isCustomer ? "customer" : "guest"}:${productKey}`;
  const visiblePets = pets.status === "ready" && pets.key === petRequestKey ? pets.items.filter((pet) => ids.includes(pet.pet_id)) : [];
  const visibleProducts = products.status === "ready" && products.key === productRequestKey ? products.items.filter((product) => productIds.includes(product.id)) : [];

  useEffect(() => {
    let cancelled = false;
    if (syncing) return () => { cancelled = true; };
    const currentIds = petKey ? petKey.split(",").map(Number) : [];
    const load = isCustomer
      ? fetchFavouritePets().then(async (items) => {
          const missing = currentIds.filter((id) => !items.some((pet) => pet.pet_id === id));
          const localItems = await Promise.all(missing.map((id) => fetchPet(String(id)).catch(() => null)));
          return [...items, ...localItems.filter((pet): pet is PublicPet => pet !== null)];
        })
      : Promise.all(currentIds.map((id) => fetchPet(String(id))));
    load.then((items) => { if (!cancelled) setPets({ key: petRequestKey, status: "ready", items }); })
      .catch(() => { if (!cancelled) setPets({ key: petRequestKey, status: "error" }); });
    return () => { cancelled = true; };
  }, [isCustomer, petKey, petRequestKey, syncing, retryKey]);

  useEffect(() => {
    let cancelled = false;
    if (syncing) return () => { cancelled = true; };
    const currentIds = productKey ? productKey.split(",").map(Number) : [];
    const load = isCustomer
      ? fetchFavouriteProducts().then(async (items) => {
          const missing = currentIds.filter((id) => !items.some((product) => product.id === id));
          const localItems = await Promise.all(missing.map((id) => fetchProduct(id).catch(() => null)));
          return [...items, ...localItems.filter((product): product is Product => product !== null)];
        })
      : Promise.all(currentIds.map((id) => fetchProduct(id)));
    load.then((items) => { if (!cancelled) setProducts({ key: productRequestKey, status: "ready", items }); })
      .catch(() => { if (!cancelled) setProducts({ key: productRequestKey, status: "error" }); });
    return () => { cancelled = true; };
  }, [isCustomer, productKey, productRequestKey, syncing, retryKey]);

  const retry = () => { void refresh(); setRetryKey((key) => key + 1); };
  const togglePet = async (id: number) => {
    setActionError("");
    try { await toggle(id); } catch { setActionError("We couldn’t remove that pet. Your favourite is still saved."); }
  };
  const toggleMerchandise = async (id: number) => {
    setActionError("");
    try { await toggleProduct(id); } catch { setActionError("We couldn’t remove that item. Your favourite is still saved."); }
  };
  const shown = tab === "pets" ? pets : products;
  const shownRequestKey = tab === "pets" ? petRequestKey : productRequestKey;
  const shownStatus = syncing || shown.key !== shownRequestKey ? "loading" : shown.status;

  return (
    <main className={`customer-dashboard customer-favourites-page${isCustomer ? "" : " is-anonymous"}`}>
      <Reveal>
        <header className="customer-favourites-hero">
          <div className="customer-favourites-hero-decor" aria-hidden="true">
            <PawPrint className="favourites-decor-paw favourites-decor-paw-one" />
            <PawPrint className="favourites-decor-paw favourites-decor-paw-two" />
            <Sparkles className="favourites-decor-sparkle" />
          </div>
          <p className="dashboard-eyebrow">YOUR PAWDIGREE COLLECTION</p>
          <h1>My Favourites</h1>
          <p>Keep the pets and merchandise you love close at hand.</p>
        </header>
      </Reveal>

      {syncError && <p className="customer-favourites-alert" role="alert">{syncError} <button type="button" onClick={retry}>Try again</button></p>}
      {actionError && <p className="customer-favourites-alert" role="alert">{actionError}</p>}

      <Reveal>
        <div className="customer-favourites-tabs" role="tablist" aria-label="Favourite categories">
          <button type="button" role="tab" aria-selected={tab === "pets"} className={tab === "pets" ? "is-active" : ""} onClick={() => setTab("pets")}>
            <PawPrint size={18} aria-hidden="true" /> Favourite Pets
          </button>
          <button type="button" role="tab" aria-selected={tab === "products"} className={tab === "products" ? "is-active" : ""} onClick={() => setTab("products")}>
            <ShoppingBag size={18} aria-hidden="true" /> Favourite Merchandise
          </button>
        </div>
      </Reveal>

      <Reveal>
      <section key={tab} role="tabpanel" className="customer-favourites-content" aria-label={tab === "pets" ? "Favourite pets" : "Favourite merchandise"}>
        {shownStatus === "loading" ? (
          <div className="customer-favourites-loading" role="status" aria-label={`Loading ${tab === "pets" ? "favourite pets" : "favourite merchandise"}`}><span /><span /><span /></div>
        ) : shownStatus === "error" ? (
          <EmptyState role="alert" icon={<Heart size={32} />} title="We couldn’t load your favourites" text="Please try again in a moment.">
            <Button onClick={retry}>Try again</Button>
          </EmptyState>
        ) : (tab === "pets" ? visiblePets.length : visibleProducts.length) === 0 ? (
          <EmptyState icon={<Heart size={32} />} title={tab === "pets" ? "No favourite pets yet" : "No favourite merchandise yet"} text={tab === "pets" ? "Tap the heart on a pet listing to save it here." : "Tap the heart on a merchandise listing to save it here."}>
            <Button onClick={() => navigate(tab === "pets" ? "/explore-pets" : "/merchandise")}>Explore {tab === "pets" ? "pets" : "merchandise"}</Button>
          </EmptyState>
        ) : tab === "pets" ? (
          <PetGrid pets={visiblePets} favs={ids} onToggleFav={togglePet} />
        ) : (
          <MerchGrid products={visibleProducts} favouriteIds={productIds} onToggleFavourite={toggleMerchandise} />
        )}
      </section>
      </Reveal>
    </main>
  );
}
