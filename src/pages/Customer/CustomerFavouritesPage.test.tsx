import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CustomerFavouritesPage from "./CustomerFavouritesPage";
import { ComparisonProvider } from "../../context/ComparisonContext";
import { FeedbackProvider } from "../../components/feedback";
import { fetchPet } from "../../services/petsApi";
import { fetchProduct } from "../../services/publicMerchandiseApi";
import type { PublicPet } from "../../data/pets";
import type { Product } from "../../data/merchandise";

vi.mock("../../services/petsApi", () => ({ fetchPet: vi.fn() }));
vi.mock("../../services/publicMerchandiseApi", () => ({ fetchProduct: vi.fn() }));
vi.mock("../../components/cart/AddToCartButton", () => ({ default: () => null }));
vi.mock("../../context/CartContext", () => ({ useCart: () => ({ addPetToCart: vi.fn() }) }));

const pet: PublicPet = {
  pet_id: 41, listing_type: "ADOPTION", name: "Milo", species: "Dog", breed: "Mixed", age: 6,
  gender: "MALE", price: null, adoption_status: "AVAILABLE", images: [],
};
const product: Product = {
  id: 51, name: "Soft Bed", price: "25000", category: 1, category_name: "Bedding",
  business_name: "Happy Pets", is_available: true, main_image: null,
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("pawdigree:favourites", "[41]");
  localStorage.setItem("pawdigree:merchandise-favourites", "[51]");
  window.dispatchEvent(new StorageEvent("storage", { key: "pawdigree:favourites" }));
  vi.mocked(fetchPet).mockResolvedValue(pet);
  vi.mocked(fetchProduct).mockResolvedValue(product);
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/favourites"]}>
      <FeedbackProvider>
      <ComparisonProvider>
        <CustomerFavouritesPage />
      </ComparisonProvider>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

describe("My Favourites", () => {
  it("loads anonymous saved pets and lets the visitor remove one", async () => {
    renderPage();
    expect(screen.getByRole("main")).toHaveClass("is-anonymous");
    expect(await screen.findByRole("heading", { name: "Milo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View" })).toHaveAttribute("href", "/pets/41");
    fireEvent.click(screen.getByRole("button", { name: "Remove Milo from favourites" }));
    await waitFor(() => expect(localStorage.getItem("pawdigree:favourites")).toBe("[]"));
  });

  it("loads anonymous merchandise in its own tab and removes it", async () => {
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: /favourite merchandise/i }));
    expect(await screen.findByRole("heading", { name: "Soft Bed" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View" })).toHaveAttribute("href", "/merchandise/51");
    fireEvent.click(screen.getByRole("button", { name: "Remove Soft Bed from favourites" }));
    await waitFor(() => expect(localStorage.getItem("pawdigree:merchandise-favourites")).toBe("[]"));
  });

  it("shows category-specific empty states", async () => {
    localStorage.setItem("pawdigree:favourites", "[]");
    localStorage.setItem("pawdigree:merchandise-favourites", "[]");
    window.dispatchEvent(new StorageEvent("storage", { key: "pawdigree:favourites" }));
    renderPage();
    expect(await screen.findByText(/tap the heart on a pet listing/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: /favourite merchandise/i }));
    expect(await screen.findByText(/tap the heart on a merchandise listing/i)).toBeInTheDocument();
  });
});
