import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { fetchPetMock, fetchPetsMock, fetchBusinessMock } = vi.hoisted(() => ({
  fetchPetMock: vi.fn(),
  fetchPetsMock: vi.fn(),
  fetchBusinessMock: vi.fn(),
}));

vi.mock("../../services/petsApi", () => ({ fetchPet: fetchPetMock, fetchPets: fetchPetsMock }));
vi.mock("../../services/publicBusinessesApi", () => ({ fetchPublicBusinessById: fetchBusinessMock }));
vi.mock("../../context/CartContext", () => ({ useCart: () => ({ addPetToCart: vi.fn() }) }));
vi.mock("../../components/reviews/ReviewsSection", () => ({ default: () => null }));

import PetsDetailPage from "./PetsDetailPage";

afterEach(() => {
  cleanup();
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

    render(
      <MemoryRouter initialEntries={["/pets/42"]}>
        <Routes>
          <Route path="/pets/:petId" element={<PetsDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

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

    render(
      <MemoryRouter initialEntries={["/pets/42"]}>
        <Routes><Route path="/pets/:petId" element={<PetsDetailPage />} /></Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("link", { name: "View Profile" }))
      .toHaveAttribute("href", "/vendors/paws-clinic");
    expect(fetchBusinessMock).not.toHaveBeenCalled();
  });
});
