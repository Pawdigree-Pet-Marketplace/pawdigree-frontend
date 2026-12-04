
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import MerchandisePage from "./MerchandisePage";
import {
  fetchMerchCategories,
  fetchProducts,
} from "../../services/publicMerchandiseApi";
import type { PagedProducts, Product } from "../../data/merchandise";

vi.mock("../../services/publicMerchandiseApi", () => ({
  fetchProducts: vi.fn(),
  fetchMerchCategories: vi.fn(),
}));

// MerchandisePage tests do not need to test cart functionality.
// Mock the button so these tests do not require CartProvider.
vi.mock("../../components/cart/AddToCartButton", () => ({
  default: () => <button type="button">Add to Cart</button>,
}));

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: "Chew Bone",
    price: "15000.00",
    category: 1,
    category_name: "Toys",
    business_name: "Happy Paws",
    is_available: true,
    main_image: null,
    ...overrides,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function renderPage(entry = "/merchandise") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <MerchandisePage />
      <RouteSearch />
    </MemoryRouter>,
  );
}

function RouteSearch() {
  return <output data-testid="route-search">{useLocation().search}</output>;
}

beforeEach(() => {
  // jsdom does not implement matchMedia (the page uses it to scroll to results)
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

  vi.mocked(fetchMerchCategories).mockResolvedValue([]);

  vi.mocked(fetchProducts).mockResolvedValue({
    count: 2,
    results: [
      makeProduct(),
      makeProduct({ id: 2, name: "Dog Leash", is_available: false }),
    ],
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("MerchandisePage", () => {
  it("shows twelve skeletons on initial load and replaces them with products", async () => {
    const request = deferred<PagedProducts>();
    vi.mocked(fetchProducts).mockReturnValueOnce(request.promise);

    renderPage();

    const loadingStatus = screen.getByRole("status", { name: "Loading products" });
    expect(loadingStatus.querySelectorAll(".merch-skeleton-card")).toHaveLength(12);
    expect(screen.getByRole("searchbox", { name: "Search merchandise" })).toBeInTheDocument();
    expect(screen.getByLabelText("Sort by")).toBeInTheDocument();

    await act(async () => {
      request.resolve({ count: 1, results: [makeProduct()] });
      await request.promise;
    });

    expect(await screen.findByRole("heading", { name: "Chew Bone" })).toBeInTheDocument();
    expect(screen.queryByRole("status", { name: "Loading products" })).not.toBeInTheDocument();
    expect(document.querySelectorAll(".merch-skeleton-card")).toHaveLength(0);
  });

  it("shows skeletons during search and filter refreshes while controls remain available", async () => {
    renderPage("/merchandise?search=dog");
    await screen.findByRole("heading", { name: "Chew Bone" });

    const filterRefresh = deferred<PagedProducts>();
    const searchRefresh = deferred<PagedProducts>();
    vi.mocked(fetchProducts)
      .mockReturnValueOnce(filterRefresh.promise)
      .mockReturnValueOnce(searchRefresh.promise);

    fireEvent.change(screen.getByLabelText("Sort by"), {
      target: { value: "price_asc" },
    });
    await waitFor(() => expect(fetchProducts).toHaveBeenCalledTimes(2));

    let loadingStatus = screen.getByRole("status", { name: "Loading products" });
    expect(loadingStatus.querySelectorAll(".merch-skeleton-card")).toHaveLength(12);
    expect(screen.getByRole("searchbox", { name: "Search merchandise" })).toHaveValue("dog");
    expect(screen.getByLabelText("Sort by")).toHaveValue("price_asc");

    await act(async () => {
      filterRefresh.resolve({
        count: 1,
        results: [makeProduct({ id: 2, name: "Dog Toy" })],
      });
      await filterRefresh.promise;
    });
    expect(await screen.findByRole("heading", { name: "Dog Toy" })).toBeInTheDocument();
    expect(document.querySelectorAll(".merch-skeleton-card")).toHaveLength(0);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search merchandise" }), {
      target: { value: "cat" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search merchandise" }));
    await waitFor(() => expect(fetchProducts).toHaveBeenCalledTimes(3));

    loadingStatus = screen.getByRole("status", { name: "Loading products" });
    expect(loadingStatus.querySelectorAll(".merch-skeleton-card")).toHaveLength(12);
    expect(screen.getByRole("searchbox", { name: "Search merchandise" })).toHaveValue("cat");
    expect(screen.getByLabelText("Sort by")).toHaveValue("price_asc");

    await act(async () => {
      searchRefresh.resolve({
        count: 1,
        results: [makeProduct({ id: 3, name: "Cat Toy" })],
      });
      await searchRefresh.promise;
    });

    expect(await screen.findByRole("heading", { name: "Cat Toy" })).toBeInTheDocument();
    expect(document.querySelectorAll(".merch-skeleton-card")).toHaveLength(0);
    expect(fetchProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "cat", sort: "price_asc" }),
    );
  });

  it("shows the heading and the products returned by the API", async () => {
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Pet Merchandise" }),
    ).toBeTruthy();

    expect(
      await screen.findByRole("heading", { name: "Chew Bone" }),
    ).toBeTruthy();

    expect(screen.getByRole("heading", { name: "Dog Leash" })).toBeTruthy();
    expect(screen.getByText("Showing 1–2 of 2 products")).toBeTruthy();

    expect(fetchProducts).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, search: "" }),
    );
  });

  it("places search and all product filters inside the banner", async () => {
    vi.mocked(fetchMerchCategories).mockResolvedValue([
      { id: 1, name: "Toys" },
    ]);

    const { container } = renderPage();
    await screen.findByRole("heading", { name: "Chew Bone" });

    const hero = container.querySelector(".mp-hero");
    const search = hero?.querySelector(".mp-search");
    const filters = hero?.querySelector(".merch-filters");

    expect(hero?.querySelector("h1")).toHaveTextContent("Pet Merchandise");
    expect(search).toBeInTheDocument();
    expect(filters).toBeInTheDocument();
    expect(search?.compareDocumentPosition(filters!))
      .toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(filters as HTMLElement).getByLabelText("Sort by"))
      .toBeInTheDocument();
    expect(within(filters as HTMLElement).getByRole("group", {
      name: "Availability",
    })).toBeInTheDocument();
    expect(within(filters as HTMLElement).getByLabelText("Category"))
      .toBeInTheDocument();
    expect(within(filters as HTMLElement).getByLabelText("Vendor"))
      .toBeInTheDocument();
    expect(within(filters as HTMLElement).getByLabelText("Minimum price in UGX"))
      .toBeInTheDocument();
    expect(container.querySelector(".mp-sidebar")).not.toBeInTheDocument();
    expect(container.querySelector(".mp-results-layout")).not.toBeInTheDocument();
    expect(container.querySelector(".merch-grid")).toBeInTheDocument();
  });

  it("marks out-of-stock products but still lists them", async () => {
    renderPage();

    const inStockCard = (
      await screen.findByRole("heading", { name: "Chew Bone" })
    ).closest("article") as HTMLElement;

    const outOfStockCard = screen
      .getByRole("heading", { name: "Dog Leash" })
      .closest("article") as HTMLElement;

    expect(within(inStockCard).getByText("In stock")).toBeTruthy();
    expect(within(outOfStockCard).getByText("Out of stock")).toBeTruthy();
  });

  it("shows an empty state when there are no products", async () => {
    vi.mocked(fetchProducts).mockResolvedValue({ count: 0, results: [] });

    renderPage();

    expect(await screen.findByText("No products listed yet")).toBeTruthy();
  });

  it("shows an error and loads again when Try again is clicked", async () => {
    vi.mocked(fetchProducts).mockRejectedValueOnce(new Error("network"));

    renderPage();

    expect(
      await screen.findByText(/couldn.t load the products/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { name: "Chew Bone" }),
    ).toBeTruthy();
  });

  it("links each card to its details page", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Chew Bone" });

    const links = screen.getAllByRole("link", { name: "View" });

    expect(links[0].getAttribute("href")).toBe("/merchandise/1");
  });

  it("keeps product card actions without exposing comparison controls", async () => {
    renderPage();

    const heading = await screen.findByRole("heading", { name: "Chew Bone" });
    const card = heading.closest("article") as HTMLElement;
    expect(within(card).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: /comparison/i }),
    ).not.toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "View" })).toHaveAttribute(
      "href",
      "/merchandise/1",
    );
    expect(within(card).getByRole("button", { name: "Add to Cart" })).toBeInTheDocument();
    expect(localStorage.getItem("pawdigree:comparison")).toBeNull();
  });

  it("rejects a minimum price above the maximum", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Chew Bone" });

    fireEvent.change(screen.getByLabelText("Minimum price in UGX"), {
      target: { value: "5000" },
    });

    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: "5000", maxPrice: "" }),
      ),
    );
    const callsBeforeInvalidRange = vi.mocked(fetchProducts).mock.calls.length;

    fireEvent.change(screen.getByLabelText("Maximum price in UGX"), {
      target: { value: "1000" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /minimum price must be less than or equal/i,
    );
    expect(fetchProducts).toHaveBeenCalledTimes(callsBeforeInvalidRange);

    fireEvent.change(screen.getByLabelText("Maximum price in UGX"), {
      target: { value: "6000" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: "5000", maxPrice: "6000" }),
      ),
    );
  });

  it("shows a removable chip as soon as a valid price filter is entered", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Chew Bone" });

    fireEvent.change(screen.getByLabelText("Minimum price in UGX"), {
      target: { value: "1000" },
    });

    const chip = await screen.findByRole("button", {
      name: /Remove filter UGX 1000/,
    });

    fireEvent.click(chip);

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /Remove filter UGX/ }),
      ).toBeNull(),
    );
  });

  it("goes back to page 1 when filters change", async () => {
    vi.mocked(fetchProducts).mockResolvedValue({
      count: 30,
      results: [makeProduct()],
    });

    renderPage("/merchandise?page=2");

    await screen.findByRole("heading", { name: "Chew Bone" });

    fireEvent.change(screen.getByLabelText("Minimum price in UGX"), {
      target: { value: "1000" },
    });

    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, minPrice: "1000" }),
      ),
    );
  });

  it("automatically combines sort, availability, category, vendor and price filters with search", async () => {
    vi.mocked(fetchMerchCategories).mockResolvedValue([
      { id: 1, name: "Toys" },
    ]);
    vi.mocked(fetchProducts).mockResolvedValue({
      count: 30,
      results: [makeProduct()],
    });
    renderPage("/merchandise?page=2&search=dog");

    await screen.findByRole("heading", { name: "Chew Bone" });
    await screen.findByRole("option", { name: "Toys" });
    expect(screen.queryByRole("button", { name: "Apply filters" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Sort by"), {
      target: { value: "price_asc" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, search: "dog", sort: "price_asc" }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "In stock" }));
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "dog",
          sort: "price_asc",
          inStock: true,
        }),
      ),
    );

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "1" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "dog",
          category: "1",
          sort: "price_asc",
          inStock: true,
        }),
      ),
    );

    fireEvent.change(screen.getByLabelText("Vendor"), {
      target: { value: "Happy Paws" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "dog",
          category: "1",
          vendor: "Happy Paws",
          sort: "price_asc",
          inStock: true,
        }),
      ),
    );

    fireEvent.change(screen.getByLabelText("Minimum price in UGX"), {
      target: { value: "1000" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ minPrice: "1000" }),
      ),
    );
    fireEvent.change(screen.getByLabelText("Maximum price in UGX"), {
      target: { value: "5000" },
    });
    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          search: "dog",
          category: "1",
          vendor: "Happy Paws",
          minPrice: "1000",
          maxPrice: "5000",
          sort: "price_asc",
          inStock: true,
        }),
      ),
    );
    expect(fetchProducts).toHaveBeenCalledTimes(7);

    expect(screen.getByRole("searchbox", { name: "Search merchandise" }))
      .toHaveValue("dog");
    expect(
      await screen.findByRole("button", {
        name: /Remove filter Vendor: Happy Paws/,
      }),
    ).toBeTruthy();
  });

  it("clears filter parameters and values while keeping the current search", async () => {
    vi.mocked(fetchMerchCategories).mockResolvedValue([
      { id: 1, name: "Toys" },
    ]);
    renderPage(
      "/merchandise?search=dog&category=1&vendor=Happy+Paws&min_price=1000&max_price=5000&in_stock=1&sort=price_asc",
    );

    await screen.findByRole("heading", { name: "Chew Bone" });
    await screen.findByRole("option", { name: "Toys" });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          search: "dog",
          category: "",
          vendor: "",
          minPrice: "",
          maxPrice: "",
          inStock: false,
          sort: "newest",
        }),
      ),
    );

    expect(screen.getByRole("searchbox", { name: "Search merchandise" }))
      .toHaveValue("dog");
    const params = new URLSearchParams(
      screen.getByTestId("route-search").textContent ?? "",
    );
    expect(params.get("search")).toBe("dog");
    expect(params.has("category")).toBe(false);
    expect(params.has("vendor")).toBe(false);
    expect(params.has("min_price")).toBe(false);
    expect(params.has("max_price")).toBe(false);
    expect(params.has("in_stock")).toBe(false);
    expect(params.has("sort")).toBe(false);
    expect(screen.getByLabelText("Category")).toHaveValue("");
    expect(screen.getByLabelText("Vendor")).toHaveValue("");
    expect(screen.getByLabelText("Sort by")).toHaveValue("newest");
    expect(screen.getByLabelText("Minimum price in UGX")).toHaveValue(null);
    expect(screen.getByLabelText("Maximum price in UGX")).toHaveValue(null);
  });

  it("keeps all active filters when a new search is submitted", async () => {
    vi.mocked(fetchMerchCategories).mockResolvedValue([
      { id: 1, name: "Toys" },
    ]);
    renderPage(
      "/merchandise?category=1&vendor=Happy+Paws&min_price=1000&sort=price_desc",
    );

    await screen.findByRole("heading", { name: "Chew Bone" });
    await screen.findByRole("option", { name: "Toys" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search merchandise" }), {
      target: { value: "cat" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search merchandise" }));

    await waitFor(() =>
      expect(fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "cat",
          category: "1",
          vendor: "Happy Paws",
          minPrice: "1000",
          sort: "price_desc",
        }),
      ),
    );
  });
});
