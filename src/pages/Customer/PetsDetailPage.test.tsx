import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { fetchPetMock, fetchPetsMock, fetchBusinessMock, addPetToCartMock } = vi.hoisted(() => ({
  fetchPetMock: vi.fn(),
  fetchPetsMock: vi.fn(),
  fetchBusinessMock: vi.fn(),
  addPetToCartMock: vi.fn(),
}));

vi.mock("../../services/petsApi", () => ({ fetchPet: fetchPetMock, fetchPets: fetchPetsMock }));
vi.mock("../../services/publicBusinessesApi", () => ({ fetchPublicBusinessById: fetchBusinessMock }));
vi.mock("../../context/CartContext", () => ({ useCart: () => ({ addPetToCart: addPetToCartMock }) }));
vi.mock("../../components/reviews/ReviewsSection", () => ({ default: () => null }));

import PetsDetailPage from "./PetsDetailPage";
import { ComparisonProvider } from "../../context/ComparisonContext";
import ComparisonTray from "../../components/comparison/ComparisonTray";
import { FeedbackProvider } from "../../components/feedback";

function renderPetPage() {
  return render(
    <MemoryRouter initialEntries={["/pets/42"]}>
      <FeedbackProvider>
      <ComparisonProvider>
        <Routes>
          <Route path="/pets/:petId" element={<PetsDetailPage />} />
        </Routes>
        <ComparisonTray />
      </ComparisonProvider>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("pet detail vendor links", () => {
  it("resolves a vendor slug from its existing business ID and links to the slug profile", async () => {
    fetchPetMock.mockResolvedValue({
      pet_id: 42,
      business: "business-uuid",
      business_name: "Paws Clinic",
      name: "Milo",
      listing_type: "ADOPTION",
      adoption_status: "AVAILABLE",
      species: "dog",
      age: 12,
      gender: "MALE",
      images: [],
    });
    fetchPetsMock.mockResolvedValue({ count: 0, results: [] });
    fetchBusinessMock.mockResolvedValue({ id: "business-uuid", slug: "paws-clinic" });

    renderPetPage();

    const profileLink = await screen.findByRole("link", { name: "View Profile" });
    expect(fetchBusinessMock).toHaveBeenCalledWith("business-uuid");
    expect(profileLink).toHaveAttribute("href", "/vendors/paws-clinic");
  });

  it("uses a business slug already included with the pet without an extra vendor request", async () => {
    fetchPetMock.mockResolvedValue({
      pet_id: 42,
      business: "business-uuid",
      business_slug: "paws-clinic",
      business_name: "Paws Clinic",
      name: "Milo",
      listing_type: "ADOPTION",
      adoption_status: "AVAILABLE",
      species: "dog",
      age: 12,
      gender: "MALE",
      images: [],
    });
    fetchPetsMock.mockResolvedValue({ count: 0, results: [] });

    renderPetPage();

    expect(await screen.findByRole("link", { name: "View Profile" }))
      .toHaveAttribute("href", "/vendors/paws-clinic");
    expect(fetchBusinessMock).not.toHaveBeenCalled();
  });

  it("adds a sale pet to comparison beside its cart action for a guest", async () => {
    fetchPetMock.mockResolvedValue({
      pet_id: 42,
      name: "Milo",
      listing_type: "SALE",
      adoption_status: "AVAILABLE",
      species: "dog",
      age: 12,
      gender: "MALE",
      price: "250000.00",
      images: [{ image: "https://example.test/milo.jpg", is_primary: true }],
    });
    fetchPetsMock.mockResolvedValue({ count: 0, results: [] });

    renderPetPage();

    const cartButton = await screen.findByRole("button", { name: "Add to Cart" });
    const compareButton = screen.getByRole("button", {
      name: "Add Milo to comparison",
    });
    const actionRow = compareButton.closest(".pd-primary-actions");

    expect(cartButton.closest(".pd-primary-actions")).toBe(actionRow);
    expect(cartButton).toHaveClass("pd-button", "pd-button-primary");
    expect(compareButton).toHaveClass(
      "pw-btn",
      "pw-btn--primary",
      "detail-comparison-button",
    );
    const cartStyle = window.getComputedStyle(cartButton);
    const comparisonStyle = window.getComputedStyle(compareButton);
    for (const property of [
      "width",
      "height",
      "minHeight",
      "padding",
      "borderRadius",
      "fontSize",
      "fontWeight",
      "lineHeight",
    ] as const) {
      expect(comparisonStyle[property]).toBe(cartStyle[property]);
    }

    fireEvent.click(cartButton);
    expect(await screen.findByRole("status", { name: "Milo added to cart" }))
      .toBeInTheDocument();
    expect(cartButton).toHaveTextContent(/added to cart/i);
    expect(addPetToCartMock).toHaveBeenCalledWith({
      id: 42,
      name: "Milo",
      price: "250000.00",
      image: "https://example.test/milo.jpg",
    });

    fireEvent.click(compareButton);
    expect(
      document.querySelector(".pd-primary-actions .detail-comparison-button"),
    ).toHaveAttribute("aria-pressed", "true");
    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByText("Milo")).toBeInTheDocument();
    expect(tray.querySelector(".comparison-tray__image")).toHaveAttribute(
      "src",
      "https://example.test/milo.jpg",
    );
    expect(JSON.parse(localStorage.getItem("pawdigree:comparison") ?? "null"))
      .toEqual({
        listing_type: "pet",
        listing_ids: [42],
        pet_listing_subtype: "SALE",
      });
  });

  it("keeps adoption beside comparison and preserves the application link", async () => {
    fetchPetMock.mockResolvedValue({
      pet_id: 42,
      name: "Milo",
      listing_type: "ADOPTION",
      adoption_status: "AVAILABLE",
      species: "dog",
      age: 12,
      gender: "MALE",
      images: [],
    });
    fetchPetsMock.mockResolvedValue({ count: 0, results: [] });

    renderPetPage();

    const adoptLink = await screen.findByRole("link", {
      name: "Adopt This Pet",
    });
    const compareButton = screen.getByRole("button", {
      name: "Add Milo to comparison",
    });
    const actionRow = compareButton.closest(".pd-primary-actions");

    expect(adoptLink).toHaveAttribute("href", "/adoption-request?pet_id=42");
    expect(adoptLink.closest(".pd-primary-actions")).toBe(actionRow);

    fireEvent.click(compareButton);
    expect(JSON.parse(localStorage.getItem("pawdigree:comparison") ?? "null"))
      .toEqual({
        listing_type: "pet",
        listing_ids: [42],
        pet_listing_subtype: "ADOPTION",
      });
  });
});
