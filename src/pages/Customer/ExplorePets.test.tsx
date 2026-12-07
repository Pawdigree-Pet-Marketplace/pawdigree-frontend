import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  cleanup,
  fireEvent,
  render as rtlRender,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import ExplorePets from "./ExplorePets";
import {
  fetchFeatured,
  fetchPetLocations,
  fetchPets,
  fetchSuggestions,
  fetchTrendingSearches,
} from "../../services/petsApi";
import type { PublicPet } from "../../data/pets";
import { MemoryRouter, useLocation } from "react-router-dom";

const { addPetToCartMock } = vi.hoisted(() => ({
  addPetToCartMock: vi.fn(),
}));

function RouteSearch() {
  return <output data-testid="route-search">{useLocation().search}</output>;
}

function render(ui: React.ReactNode) {
  return rtlRender(
    <MemoryRouter initialEntries={["/explore-pets"]}>
      {ui}
      <RouteSearch />
    </MemoryRouter>,
  );
}

vi.mock("../../services/petsApi", () => ({
  fetchPets: vi.fn(),
  fetchPetLocations: vi.fn(),
  fetchFeatured: vi.fn(),
  fetchTrendingSearches: vi.fn(),
  fetchSuggestions: vi.fn(),
}));

vi.mock("../../context/CartContext", () => ({
  useCart: () => ({
    addPetToCart: addPetToCartMock,
  }),
}));

vi.mock(
  "../../components/navigation/CustomerTopNavbar/CustomerTopNavbar",
  () => ({
    default: () => <nav aria-label="Main navigation" />,
  }),
);

function makePet(overrides: Partial<PublicPet> = {}): PublicPet {
  return {
    pet_id: 1,
    name: "Rex",
    species: "Dog",
    breed: "Labrador",
    age: 14,
    gender: "MALE",
    listing_type: "SALE",
    price: "250000.00",
    business_name: "Sunrise Pet Haven",
    images: [],
    ...overrides,
  };
}

const rex = makePet();
const amber = makePet({
  pet_id: 2,
  name: "Amber",
  species: "Cat",
  breed: "Persian",
  gender: "FEMALE",
  listing_type: "ADOPTION",
  price: null,
});

beforeEach(() => {
  // jsdom does not implement these browser APIs
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState(null, "", "/explore-pets");
  localStorage.clear();

  vi.mocked(fetchPets).mockResolvedValue({ count: 2, results: [rex, amber] });
  vi.mocked(fetchPetLocations).mockResolvedValue(["Kampala", "Entebbe"]);
  vi.mocked(fetchFeatured).mockResolvedValue([]);
  vi.mocked(fetchTrendingSearches).mockResolvedValue([]);
  vi.mocked(fetchSuggestions).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ExplorePets page", () => {
  it("shows the heading and the pets returned by the API", async () => {
    render(<ExplorePets />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Explore Pets" }),
    ).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Rex" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Amber" })).toBeTruthy();
    expect(screen.getByText("Showing 1–2 of 2 pets")).toBeTruthy();
  });

  it("asks the API for the first page on load", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    expect(fetchPets).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, search: "", species: [] }),
    );
  });

  it("shows an empty state when there are no pets", async () => {
    vi.mocked(fetchPets).mockResolvedValue({ count: 0, results: [] });
    render(<ExplorePets />);

    expect(await screen.findByText("No pets listed yet")).toBeTruthy();
  });

  it("shows an error and loads again when Try again is clicked", async () => {
    vi.mocked(fetchPets).mockRejectedValueOnce(new Error("network"));
    render(<ExplorePets />);

    expect(await screen.findByText(/couldn.t load the pets/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Rex" })).toBeTruthy();
  });

  it("searches when the search form is submitted", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const input = screen.getByLabelText(
      "Search pets, breeds, locations or vendors",
    );
    fireEvent.change(input, { target: { value: "chinchilla rabbit" } });
    fireEvent.click(screen.getByRole("button", { name: "Search pets" }));

    await waitFor(() =>
      expect(fetchPets).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "chinchilla rabbit", page: 1 }),
      ),
    );
    expect(screen.getByTestId("route-search")).toHaveTextContent("search=chinchilla+rabbit");
  });

  it("filters by species from the quick picks and shows a removable chip", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    fireEvent.click(screen.getByRole("button", { name: "Dogs" }));

    await waitFor(() =>
      expect(fetchPets).toHaveBeenLastCalledWith(
        expect.objectContaining({ species: ["dog"] }),
      ),
    );

    // the chip appears; removing it clears the filter
    const chip = await screen.findByRole("button", {
      name: /Remove filter Dogs/,
    });
    fireEvent.click(chip);
    await waitFor(() =>
      expect(fetchPets).toHaveBeenLastCalledWith(
        expect.objectContaining({ species: [] }),
      ),
    );
  });

  it("shows Top picks on the clean view and hides them once a filter is active", async () => {
    const pick = {
      ...makePet({ pet_id: 3, name: "Bella" }),
      reason: "Just listed",
    };
    vi.mocked(fetchFeatured).mockResolvedValue([pick]);
    render(<ExplorePets />);

    expect(
      await screen.findByRole("heading", { name: "Top picks" }),
    ).toBeTruthy();
    expect(await screen.findByText(/Top pick · Just listed/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Dogs" }));
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "Top picks" })).toBeNull(),
    );
  });

  it("goes to the next page with the pagination buttons", async () => {
    vi.mocked(fetchPets).mockResolvedValue({
      count: 30,
      results: [rex, amber],
    });
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() =>
      expect(fetchPets).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      ),
    );
  });

  it("combines locations with search, resets pagination, and clears back to all pets", async () => {
    const user = userEvent.setup();
    vi.mocked(fetchPets).mockImplementation(async (query) => ({
      count: query.locations.length ? 4 : 30,
      results: [rex, amber],
    }));
    rtlRender(
      <MemoryRouter initialEntries={["/explore-pets?search=Rex&page=2"]}>
        <ExplorePets />
        <RouteSearch />
      </MemoryRouter>,
    );
    await screen.findByRole("heading", { name: "Rex" });
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    expect(document.querySelector(".pager__status")).toHaveTextContent("of 3");

    const filterForm = document.getElementById("pet-filters") as HTMLFormElement;
    const towns = within(filterForm).getByRole("group", { name: "Available pet locations" });
    await user.click(await within(towns).findByRole("button", { name: "Kampala" }));
    await user.click(within(filterForm).getByRole("button", { name: "Apply filters" }));

    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "Rex", locations: ["Kampala"], page: 1 }),
    ));
    expect(screen.getByTestId("route-search")).toHaveTextContent("search=Rex");

    await user.click(within(filterForm).getByRole("button", { name: "Clear all" }));
    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "", locations: [], page: 1 }),
    ));
    expect(screen.getByRole("heading", { name: "All pets" })).toBeInTheDocument();
  });

  it("applies multiple selected towns in one pet query", async () => {
    const user = userEvent.setup();
    const kampalaPet = makePet({ pet_id: 3, name: "Kampala Rex", location: "Kampala" });
    const entebbePet = makePet({ pet_id: 4, name: "Entebbe Amber", location: "Entebbe" });
    vi.mocked(fetchPets).mockImplementation(async (query) => ({
      count: query.locations.length ? 2 : 4,
      results: query.locations.length ? [kampalaPet, entebbePet] : [rex, amber],
    }));
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const filterForm = document.getElementById("pet-filters") as HTMLFormElement;
    const towns = within(filterForm).getByRole("group", { name: "Available pet locations" });
    await user.click(await within(towns).findByRole("button", { name: "Kampala" }));
    await user.click(await within(towns).findByRole("button", { name: "Entebbe" }));
    await user.click(within(filterForm).getByRole("button", { name: "Apply filters" }));

    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ locations: ["Kampala", "Entebbe"], page: 1 }),
    ));
    expect(await screen.findByRole("heading", { name: "Kampala Rex" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Entebbe Amber" })).toBeInTheDocument();
  });

  it("saves a pet to favourites and remembers it", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const heart = screen.getByRole("button", {
      name: "Save Rex to favourites",
    });
    expect(heart.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(heart);

    const saved = screen.getByRole("button", {
      name: "Remove Rex from favourites",
    });
    expect(saved.getAttribute("aria-pressed")).toBe("true");
    expect(
      JSON.parse(localStorage.getItem("pawdigree:favourites") ?? "[]"),
    ).toEqual([1]);
  });

  it("keeps pet card actions without exposing comparison controls", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const rexCard = screen.getByRole("heading", { name: "Rex" }).closest("article") as HTMLElement;
    expect(within(rexCard).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      within(rexCard).queryByRole("button", { name: /comparison/i }),
    ).not.toBeInTheDocument();
    expect(within(rexCard).getByRole("link", { name: "View" }))
      .toHaveAttribute("href", "/pets/1");
    fireEvent.click(
      within(rexCard).getByRole("button", { name: "Add to Cart" }),
    );
    expect(await within(rexCard).findByRole("button", { name: "Added" }))
      .toBeInTheDocument();
    expect(addPetToCartMock).toHaveBeenCalledWith({
      id: 1,
      name: "Rex",
      price: "250000.00",
      image: undefined,
    });

    const amberCard = screen.getByRole("heading", { name: "Amber" }).closest("article") as HTMLElement;
    expect(within(amberCard).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      within(amberCard).queryByRole("button", { name: /comparison/i }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem("pawdigree:comparison")).toBeNull();
  });

  it("links each card to its detail page", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const links = screen.getAllByRole("link", { name: "View" });
    expect(links[0].getAttribute("href")).toBe("/pets/1");
  });
});
