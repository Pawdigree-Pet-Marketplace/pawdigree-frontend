import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import {
  act,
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

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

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
  vi.useRealTimers();
  cleanup();
  vi.clearAllMocks();
});

describe("ExplorePets page", () => {
  it("places the filters above listings without an Apply Filters button", async () => {
    vi.mocked(fetchFeatured).mockResolvedValue([
      { ...makePet({ pet_id: 3, name: "Bella" }), reason: "Just listed" },
    ]);
    render(<ExplorePets />);

    const filters = screen.getByRole("group", { name: "Filter and sort pets" });
    const filterSection = filters.closest(".ep-filter-section") as HTMLElement;
    const featuredPetHeading = await screen.findByRole("heading", { name: "Bella" });
    const featuredPetCard = featuredPetHeading.closest("article") as HTMLElement;
    const resultPetHeading = await screen.findByRole("heading", { name: "Rex" });
    const resultPetCard = resultPetHeading.closest("article") as HTMLElement;

    expect(filterSection.parentElement).toBe(document.querySelector(".ep-page"));
    expect(filterSection.compareDocumentPosition(featuredPetCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(filterSection.compareDocumentPosition(resultPetCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply filters" })).not.toBeInTheDocument();
  });

  it("shows species choices only in the top banner", () => {
    render(<ExplorePets />);

    const bannerSpecies = screen.getByRole("group", { name: "Browse by species" });
    const filters = screen.getByRole("group", { name: "Filter and sort pets" });
    expect(within(bannerSpecies).getAllByRole("button").map((button) => button.textContent?.trim()))
      .toEqual(["Dogs", "Cats", "Rabbits", "Birds", "Fish"]);
    expect(within(filters).queryByText("Species")).not.toBeInTheDocument();
    expect(within(filters).queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("keeps the active location in its field and omits the price explanation", async () => {
    const user = userEvent.setup();
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const filterPanel = document.getElementById("pet-filters") as HTMLElement;
    const towns = within(filterPanel).getByRole("group", { name: "Available pet locations" });
    await user.click(await within(towns).findByRole("button", { name: "Kampala" }));

    expect(within(filterPanel).getByRole("combobox", { name: "Location" })).toHaveValue("Kampala");
    expect(within(filterPanel).queryByRole("list", { name: "Selected locations" })).not.toBeInTheDocument();
    expect(within(filterPanel).queryByText("Only pets for sale have a price. Adoption pets are hidden when you set one.")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Active filters" })).toBeNull();
    expect(within(filterPanel).getByRole("button", { name: "Clear all" })).toBeInTheDocument();
  });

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
    expect(screen.getByRole("button", { name: "Dogs" }))
      .toHaveAttribute("aria-pressed", "false");
  });

  it("automatically filters for each species selected in the banner", async () => {
    render(<ExplorePets />);
    await screen.findByRole("heading", { name: "Rex" });

    const selections = [
      ["Dogs", "dog"],
      ["Cats", "cat"],
      ["Rabbits", "rabbit"],
      ["Birds", "bird"],
      ["Fish", "fish"],
    ] as const;
    const expectedSpecies: string[] = [];

    for (const [label, key] of selections) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${label}$`) }));
      expectedSpecies.push(key);
      await waitFor(() =>
        expect(fetchPets).toHaveBeenLastCalledWith(
          expect.objectContaining({ species: expectedSpecies }),
        ),
      );
      expect(screen.getByRole("button", { name: new RegExp(`^${label}$`) }))
        .toHaveAttribute("aria-pressed", "true");
    }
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

    await user.click(screen.getByRole("button", { name: "Dogs" }));
    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "Rex", species: ["dog"], page: 1 }),
    ));

    const filterPanel = document.getElementById("pet-filters") as HTMLElement;
    const towns = within(filterPanel).getByRole("group", { name: "Available pet locations" });
    await user.click(await within(towns).findByRole("button", { name: "Kampala" }));
    expect(within(filterPanel).getByRole("combobox", { name: "Location" })).toHaveValue("Kampala");

    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "Rex", species: ["dog"], locations: ["Kampala"], page: 1 }),
    ));
    expect(screen.getByTestId("route-search")).toHaveTextContent("search=Rex");

    await user.click(within(filterPanel).getByRole("button", { name: "Clear all" }));
    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "", species: [], locations: [], page: 1 }),
    ));
    expect(screen.getByRole("heading", { name: "All pets" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dogs" })).toHaveAttribute("aria-pressed", "false");
    expect(within(filterPanel).getByRole("combobox", { name: "Location" })).toHaveValue("");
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

    const filterPanel = document.getElementById("pet-filters") as HTMLElement;
    const towns = within(filterPanel).getByRole("group", { name: "Available pet locations" });
    await user.click(await within(towns).findByRole("button", { name: "Kampala" }));
    await user.click(await within(towns).findByRole("button", { name: "Entebbe" }));
    expect(within(filterPanel).getByRole("combobox", { name: "Location" })).toHaveValue("Kampala, Entebbe");

    await waitFor(() => expect(fetchPets).toHaveBeenLastCalledWith(
      expect.objectContaining({ locations: ["Kampala", "Entebbe"], page: 1 }),
    ));
    expect(await screen.findByRole("heading", { name: "Kampala Rex" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Entebbe Amber" })).toBeInTheDocument();
  });

  it("debounces multiple filter edits into one request using the latest values", async () => {
    vi.useFakeTimers();
    render(<ExplorePets />);

    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(fetchPets).toHaveBeenCalledTimes(1);

    const filters = screen.getByRole("group", { name: "Filter and sort pets" });
    fireEvent.change(within(filters).getByLabelText("Sort by"), {
      target: { value: "price_asc" },
    });
    fireEvent.click(within(filters).getByRole("button", { name: "Adoption" }));
    fireEvent.click(screen.getByRole("button", { name: "Cats" }));
    expect(fetchPets).toHaveBeenCalledTimes(1);

    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(fetchPets).toHaveBeenCalledTimes(2);
    expect(fetchPets).toHaveBeenLastCalledWith(expect.objectContaining({
      sort: "price_asc",
      listingType: "ADOPTION",
      species: ["cat"],
      page: 1,
    }));
  });

  it("does not let an older request overwrite results for newer filters", async () => {
    vi.useFakeTimers();
    const oldRequest = deferred<{ count: number; results: PublicPet[] }>();
    const newRequest = deferred<{ count: number; results: PublicPet[] }>();
    vi.mocked(fetchPets)
      .mockReturnValueOnce(oldRequest.promise)
      .mockReturnValueOnce(newRequest.promise);
    render(<ExplorePets />);

    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    fireEvent.click(screen.getByRole("button", { name: "Dogs" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });

    await act(async () => { newRequest.resolve({ count: 1, results: [rex] }); });
    expect(screen.getByRole("heading", { name: "Rex" })).toBeInTheDocument();
    await act(async () => { oldRequest.resolve({ count: 1, results: [amber] }); });
    expect(screen.getByRole("heading", { name: "Rex" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Amber" })).not.toBeInTheDocument();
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
