import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import ListingComparisonPage from "./ListingComparisonPage";
import { ComparisonProvider } from "../../context/ComparisonContext";
import type {
  ComparisonPet,
  ComparisonProduct,
  ComparisonResponse,
  ComparisonService,
} from "../../services/comparisonApi";

const { compareListingsMock } = vi.hoisted(() => ({
  compareListingsMock: vi.fn(),
}));

vi.mock("../../services/comparisonApi", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/comparisonApi")>();
  return { ...actual, compareListings: compareListingsMock };
});

const STORAGE_KEY = "pawdigree:comparison";

function product(
  id: number,
  name: string,
  overrides: Partial<ComparisonProduct> = {},
): ComparisonProduct {
  return {
    id,
    name,
    price: "25000",
    category: 1,
    category_name: "Accessories",
    business: 10,
    business_name: "Happy Paws",
    is_available: true,
    main_image: `https://img.test/${id}.jpg`,
    description: "A useful pet product.",
    images: [],
    average_rating: 4.5,
    review_count: 2,
    ...overrides,
  };
}

function service(
  id: number,
  name: string,
  overrides: Partial<ComparisonService> = {},
): ComparisonService {
  return {
    service_id: id,
    name,
    service_type: "Grooming",
    description: "Gentle care for pets.",
    price: "50000",
    duration: 90,
    availability_status: "available",
    category_name: "Pet care",
    business_name: "Paws Clinic",
    city_district: "Kampala",
    image: `https://img.test/service-${id}.jpg`,
    average_rating: 4.8,
    review_count: 5,
    ...overrides,
  };
}

function pet(
  id: number,
  name: string,
  overrides: Partial<ComparisonPet> = {},
): ComparisonPet {
  return {
    pet_id: id,
    business: 30,
    business_name: "Sunrise Pet Haven",
    listing_type: "SALE",
    name,
    species: "Dog",
    breed: "Labrador",
    age: 14,
    gender: "MALE",
    size: "LARGE",
    description: "Friendly and playful.",
    price: "300000",
    adoption_status: null,
    images: [
      { image: `https://img.test/pet-${id}.jpg`, is_primary: true },
    ],
    created_at: "2026-01-01T10:00:00Z",
    average_rating: 4.9,
    review_count: 3,
    city_district: "Entebbe",
    ...overrides,
  };
}

function response(
  listing_type: ComparisonResponse["listing_type"],
  results: ComparisonResponse["results"],
): ComparisonResponse {
  return { listing_type, results };
}

function renderPage(
  listingType?: "product" | "service" | "pet",
  listingIds: number[] = [],
  petSubtype?: "SALE" | "ADOPTION",
) {
  if (listingType && listingIds.length > 0) {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        listing_type: listingType,
        listing_ids: listingIds,
        ...(listingType === "pet"
          ? { pet_listing_subtype: petSubtype }
          : {}),
      }),
    );
  }

  return render(
    <MemoryRouter>
      <ComparisonProvider>
        <ListingComparisonPage />
      </ComparisonProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
});

describe("ListingComparisonPage", () => {
  it("shows a useful empty state and does not request comparison data", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "Your comparison is empty" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse pets" })).toHaveAttribute(
      "href",
      "/explore-pets",
    );
    expect(compareListingsMock).not.toHaveBeenCalled();
  });

  it("does not render a table or call the API with fewer than two selections", () => {
    renderPage("product", [8]);

    expect(
      screen.getByRole("heading", { name: "Select one more listing" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(compareListingsMock).not.toHaveBeenCalled();
  });

  it("shows a loading state while the backend comparison request is pending", async () => {
    let resolveRequest!: (value: ComparisonResponse) => void;
    compareListingsMock.mockReturnValue(
      new Promise<ComparisonResponse>((resolve) => {
        resolveRequest = resolve;
      }),
    );

    renderPage("product", [8, 9]);

    expect(await screen.findByRole("status", { name: "Loading comparison" }))
      .toBeInTheDocument();
    resolveRequest(response("product", [product(8, "Collar"), product(9, "Lead")]));
    expect(await screen.findByRole("link", { name: "Collar" }))
      .toBeInTheDocument();
  });

  it("compares product details from the backend and links back to merchandise", async () => {
    compareListingsMock.mockResolvedValue(
      response("product", [
        product(8, "Collar"),
        product(9, "Travel bowl", {
          price: "15000",
          is_available: false,
          business_name: "Paw Place",
        }),
      ]),
    );

    renderPage("product", [8, 9]);

    expect(await screen.findByText("UGX 25,000")).toBeInTheDocument();
    expect(screen.getByText("UGX 15,000")).toBeInTheDocument();
    expect(screen.getAllByText("Accessories")).toHaveLength(2);
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Collar" })).toHaveAttribute(
      "src",
      "https://img.test/8.jpg",
    );
    expect(screen.getByRole("link", { name: "Browse merchandise" }))
      .toHaveAttribute("href", "/merchandise");
    expect(compareListingsMock).toHaveBeenCalledWith("product", [8, 9]);
  });

  it("uses an accessible fallback when a listing has no image", async () => {
    compareListingsMock.mockResolvedValue(
      response("product", [
        product(8, "Collar", { main_image: null, images: [] }),
        product(9, "Lead"),
      ]),
    );

    renderPage("product", [8, 9]);

    expect(
      await screen.findByRole("img", { name: "Collar image unavailable" }),
    ).toBeInTheDocument();
  });

  it("shows service-specific attributes without product or pet fields", async () => {
    compareListingsMock.mockResolvedValue(
      response("service", [
        service(18, "Gentle grooming"),
        service(19, "Dental check", {
          duration: 30,
          availability_status: "unavailable",
        }),
      ]),
    );

    renderPage("service", [18, 19]);

    expect(await screen.findAllByText("Gentle care for pets.")).toHaveLength(2);
    expect(screen.getByText("1 hr 30 min")).toBeInTheDocument();
    expect(screen.getByText("30 minutes")).toBeInTheDocument();
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getAllByText("Kampala")).toHaveLength(2);
    expect(
      screen.getByRole("rowheader", { name: "Availability status" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("rowheader", { name: "Availability" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse services" }))
      .toHaveAttribute("href", "/services");
    expect(compareListingsMock).toHaveBeenCalledWith("service", [18, 19]);
  });

  it("compares sale pets with their sale price and pet-specific details", async () => {
    compareListingsMock.mockResolvedValue(
      response("pet", [pet(31, "Milo"), pet(32, "Luna", { breed: "Beagle" })]),
    );

    renderPage("pet", [31, 32], "SALE");

    expect(await screen.findAllByText("UGX 300,000")).toHaveLength(2);
    expect(screen.getAllByText("For sale")).toHaveLength(2);
    expect(screen.getAllByText("1 year 2 months old")).toHaveLength(2);
    expect(screen.getAllByText("Large")).toHaveLength(2);
    expect(screen.getAllByText("Entebbe")).toHaveLength(2);
    expect(compareListingsMock).toHaveBeenCalledWith("pet", [31, 32]);
  });

  it("keeps backend results associated with the selected listing order", async () => {
    compareListingsMock.mockResolvedValue(
      response("product", [product(9, "Lead"), product(8, "Collar")]),
    );

    renderPage("product", [8, 9]);

    const table = await screen.findByRole("table");
    const columns = within(table).getAllByRole("columnheader");
    expect(columns[1]).toHaveTextContent("Collar");
    expect(columns[2]).toHaveTextContent("Lead");
  });

  it("compares adoption pets without displaying a zero price", async () => {
    compareListingsMock.mockResolvedValue(
      response("pet", [
        pet(41, "Milo", {
          listing_type: "ADOPTION",
          price: null,
          adoption_status: "AVAILABLE",
        }),
        pet(42, "Luna", {
          listing_type: "ADOPTION",
          price: null,
          adoption_status: "PENDING",
        }),
      ]),
    );

    renderPage("pet", [41, 42], "ADOPTION");

    expect(await screen.findAllByText("For adoption")).toHaveLength(2);
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.queryByText(/^UGX 0/)).not.toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Price/ })).not.toBeInTheDocument();
  });

  it("rejects backend pets with a subtype that conflicts with the selection", async () => {
    compareListingsMock.mockResolvedValue(
      response("pet", [
        pet(41, "Milo", {
          listing_type: "SALE",
        }),
        pet(42, "Luna", {
          listing_type: "ADOPTION",
          price: null,
          adoption_status: "AVAILABLE",
        }),
      ]),
    );

    renderPage("pet", [41, 42], "ADOPTION");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "different listing type",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("removes one listing and refreshes the comparison using the remaining IDs", async () => {
    compareListingsMock
      .mockResolvedValueOnce(
        response("product", [
          product(8, "Collar"),
          product(9, "Travel bowl"),
          product(10, "Lead"),
        ]),
      )
      .mockResolvedValueOnce(
        response("product", [product(8, "Collar"), product(10, "Lead")]),
      );

    renderPage("product", [8, 9, 10]);
    expect(await screen.findByRole("link", { name: "Travel bowl" }))
      .toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove Travel bowl from comparison",
      }),
    );

    await waitFor(() =>
      expect(compareListingsMock).toHaveBeenLastCalledWith("product", [8, 10]),
    );
    expect(await screen.findByRole("link", { name: "Lead" }))
      .toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Travel bowl" }))
      .not.toBeInTheDocument();
  });

  it("clears every selection and returns to the empty state", async () => {
    compareListingsMock.mockResolvedValue(
      response("service", [service(18, "Grooming"), service(19, "Dental")]),
    );

    renderPage("service", [18, 19]);
    await screen.findByRole("link", { name: "Grooming" });
    fireEvent.click(screen.getByRole("button", { name: "Clear Comparison" }));

    expect(
      await screen.findByRole("heading", { name: "Your comparison is empty" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
    expect(compareListingsMock).toHaveBeenCalledTimes(1);
  });

  it("shows unavailable-listing errors, allows removal, and retries the backend request", async () => {
    compareListingsMock
      .mockRejectedValueOnce(
        new Error(
          "listing_ids: These listings are missing or not publicly available.",
        ),
      )
      .mockResolvedValueOnce(
        response("product", [product(8, "Collar"), product(9, "Lead")]),
      );

    renderPage("product", [8, 9]);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "no longer publicly available",
    );
    expect(
      screen.getByRole("button", {
        name: "Remove listing 8 from comparison",
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Collar" }))
      .toBeInTheDocument();
    expect(compareListingsMock).toHaveBeenCalledTimes(2);
  });

  it("rejects incomplete backend data instead of showing a partial table", async () => {
    compareListingsMock.mockResolvedValue(
      response("product", [product(8, "Collar")]),
    );

    renderPage("product", [8, 9]);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "did not include every selected listing",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
