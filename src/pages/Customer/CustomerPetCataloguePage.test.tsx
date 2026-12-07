import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import CustomerPetCataloguePage from "./CustomerPetCataloguePage";
import { apiRequest } from "../../services/api";

vi.mock("../../services/api", () => ({ apiRequest: vi.fn() }));
vi.mock("../../components/navigation/CustomerDashboardNav/CustomerDashboardNav", () => ({ default: () => <nav>Customer navigation</nav> }));

function RouteSearch() {
  return <div data-testid="route-search">{useLocation().search}</div>;
}

function renderCatalogue() {
  return rtlRender(
    <MemoryRouter initialEntries={["/pets?search=dog&listing_type=ADOPTION"]}>
      <CustomerPetCataloguePage />
      <RouteSearch />
    </MemoryRouter>,
  );
}

type CatalogueResponse = {
  count: number;
  results: {
    pet_id: number;
    name: string;
    species: string;
    breed: string;
    age: number;
    gender: "MALE" | "FEMALE" | "UNKNOWN";
    listing_type: "ADOPTION" | "SALE";
    price: number | null;
    images: never[];
  }[];
};

function responseFor(name: string, count = 1): CatalogueResponse {
  return {
    count,
    results: [
      {
        pet_id: count + name.length,
        name,
        species: "Dog",
        breed: "Mixed",
        age: 6,
        gender: "MALE",
        listing_type: "ADOPTION",
        price: null,
        images: [],
      },
    ],
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

describe("Customer pet catalogue", () => {
  afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); window.history.replaceState(null, "", "/"); vi.clearAllMocks(); });
  it("loads URL criteria and automatically applies catalogue filters", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    vi.mocked(apiRequest).mockResolvedValue({ count: 0, results: [] });
    renderCatalogue();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/pets/public/?search=dog&listing_type=ADOPTION"));

    expect(screen.queryByRole("button", { name: "Apply filters" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Species / category"), { target: { value: "cat" } });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=cat&listing_type=ADOPTION",
      ),
    );

    fireEvent.change(screen.getByLabelText("Breed"), { target: { value: "Labrador" } });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=cat&listing_type=ADOPTION&breed=Labrador",
      ),
    );

    fireEvent.change(screen.getByLabelText("Purpose"), { target: { value: "SALE" } });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=cat&listing_type=SALE&breed=Labrador",
      ),
    );

    fireEvent.change(screen.getByLabelText("Gender"), { target: { value: "FEMALE" } });
    fireEvent.change(screen.getByLabelText("Minimum age (months)"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Maximum age (months)"), { target: { value: "12" } });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=cat&listing_type=SALE&gender=FEMALE&breed=Labrador&age_min=2&age_max=12",
      ),
    );

    expect(screen.getByTestId("route-search")).toHaveTextContent("listing_type=SALE");
    expect(screen.getByTestId("route-search")).toHaveTextContent("breed=Labrador");
    expect(screen.getByTestId("route-search")).toHaveTextContent("age_min=2");
    expect(screen.getByTestId("route-search")).toHaveTextContent("age_max=12");
  }, 15_000);

  it("clears every filter, updates the URL and reloads unfiltered results", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    vi.mocked(apiRequest).mockResolvedValue({ count: 0, results: [] });
    renderCatalogue();

    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith(
        "/pets/public/?search=dog&listing_type=ADOPTION",
      ),
    );
    fireEvent.change(screen.getByLabelText("Breed"), {
      target: { value: "Labrador" },
    });
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=dog&listing_type=ADOPTION&breed=Labrador",
      ),
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);

    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith("/pets/public/?"),
    );
    expect(screen.getByTestId("route-search")).toBeEmptyDOMElement();
    expect(screen.getByLabelText("Search pet listings")).toHaveValue("");
    expect(screen.getByLabelText("Species / category")).toHaveValue("");
    expect(screen.getByLabelText("Purpose")).toHaveValue("");
    expect(screen.getByLabelText("Gender")).toHaveValue("");
    expect(screen.getByLabelText("Breed")).toHaveValue("");
    expect(screen.getByLabelText("Minimum age (months)")).toHaveValue(null);
    expect(screen.getByLabelText("Maximum age (months)")).toHaveValue(null);
  });

  it("keeps search submission separate from automatic filter edits", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    vi.mocked(apiRequest).mockResolvedValue({ count: 0, results: [] });
    renderCatalogue();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));

    expect(screen.getByText("Search pet listings").nextElementSibling)
      .toHaveClass("dashboard-search-row");
    fireEvent.change(screen.getByLabelText("Search pet listings"), {
      target: { value: "cat" },
    });
    expect(apiRequest).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Search pets" }));

    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        "/pets/public/?search=cat&listing_type=ADOPTION",
      ),
    );
  });

  it("keeps catalogue details actions without adding comparison controls", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    vi.mocked(apiRequest).mockResolvedValue({
      count: 1,
      results: [
        {
          pet_id: 44,
          name: "Milo",
          species: "Dog",
          breed: "Mixed",
          age: 6,
          gender: "MALE",
          listing_type: "ADOPTION",
          price: null,
          images: [],
        },
      ],
    });

    renderCatalogue();
    expect(await screen.findByRole("heading", { name: "Milo" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /comparison/i }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem("pawdigree:comparison")).toBeNull();
    expect(screen.getByRole("link", { name: "View details for Milo" }))
      .toHaveAttribute("href", "/pets/44");
  });

  it("shows 20 skeletons for initial, search, and filter requests", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const initialRequest = deferred<CatalogueResponse>();
    const searchRequest = deferred<CatalogueResponse>();
    const filterRequest = deferred<CatalogueResponse>();
    vi.mocked(apiRequest)
      .mockReturnValueOnce(initialRequest.promise)
      .mockReturnValueOnce(searchRequest.promise)
      .mockReturnValueOnce(filterRequest.promise);
    const { container } = renderCatalogue();

    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Finding pets for you...",
    );
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(20);
    expect(screen.getByLabelText("Species / category")).toBeEnabled();
    expect(screen.getByLabelText("Purpose")).toBeEnabled();

    initialRequest.resolve(responseFor("Milo"));
    expect(await screen.findByRole("heading", { name: "Milo" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Species / category"), {
      target: { value: "cat" },
    });
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Finding pets for you...",
    );
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(20);
    expect(screen.queryByRole("heading", { name: "Milo" })).not.toBeInTheDocument();
    expect(screen.queryByText("1 listing found")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Breed")).toBeEnabled();

    searchRequest.resolve(responseFor("Nala", 2));
    expect(await screen.findByRole("heading", { name: "Nala" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Purpose"), {
      target: { value: "SALE" },
    });
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(3));
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(20);
    expect(screen.queryByRole("heading", { name: "Nala" })).not.toBeInTheDocument();
    expect(screen.queryByText("2 listings found")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Purpose")).toBeEnabled();

    filterRequest.resolve(responseFor("Coco", 3));
    expect(await screen.findByRole("heading", { name: "Coco" })).toBeInTheDocument();
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(0);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps errors distinct from loading and empty results", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const failedRequest = deferred<CatalogueResponse>();
    vi.mocked(apiRequest).mockReturnValueOnce(failedRequest.promise);
    const { container } = renderCatalogue();

    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Finding pets for you...",
    );
    failedRequest.reject(new Error("network error"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not load pet listings. Please try again later.",
    );
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(0);
    expect(
      screen.queryByRole("heading", { name: "No pets match these filters" }),
    ).not.toBeInTheDocument();

    cleanup();
    vi.mocked(apiRequest).mockResolvedValueOnce({ count: 0, results: [] });
    renderCatalogue();

    expect(
      await screen.findByRole("heading", { name: "No pets match these filters" }),
    ).toBeInTheDocument();
    expect(screen.getByText("0 listings found")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("ignores an older cancelled response after a newer query succeeds", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const oldRequest = deferred<CatalogueResponse>();
    const newRequest = deferred<CatalogueResponse>();
    vi.mocked(apiRequest)
      .mockReturnValueOnce(oldRequest.promise)
      .mockReturnValueOnce(newRequest.promise);
    const { container } = renderCatalogue();

    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText("Breed"), {
      target: { value: "Labrador" },
    });
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(2));
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(20);

    newRequest.resolve(responseFor("Nala", 2));
    expect(await screen.findByRole("heading", { name: "Nala" })).toBeInTheDocument();
    oldRequest.resolve(responseFor("Milo", 1));

    await waitFor(() =>
      expect(screen.getByText("2 listings found")).toBeInTheDocument(),
    );
    expect(screen.queryByRole("heading", { name: "Milo" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nala" })).toBeInTheDocument();
  });

  it("keeps pagination controls available without showing stale page totals", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const firstPageRequest = deferred<CatalogueResponse>();
    const secondPageRequest = deferred<CatalogueResponse>();
    vi.mocked(apiRequest)
      .mockReturnValueOnce(firstPageRequest.promise)
      .mockReturnValueOnce(secondPageRequest.promise);
    const { container } = renderCatalogue();

    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    firstPageRequest.resolve(responseFor("Milo", 21));
    expect(await screen.findByRole("heading", { name: "Milo" })).toBeInTheDocument();
    expect(await screen.findByRole("navigation", { name: "Catalogue pages" }))
      .toBeInTheDocument();

    const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(2));
    expect(apiRequest).toHaveBeenLastCalledWith(
      "/pets/public/?search=dog&listing_type=ADOPTION&page=2",
    );
    expect(screen.getByRole("navigation", { name: "Catalogue pages" }))
      .toBeInTheDocument();
    expect(screen.getByText("Page 2", { exact: true })).toBeInTheDocument();
    expect(screen.queryByText("Page 2 of 2")).not.toBeInTheDocument();
    expect(
      container.querySelectorAll(".pet-catalogue-skeleton-card"),
    ).toHaveLength(20);
    expect(screen.queryByRole("heading", { name: "Milo" })).not.toBeInTheDocument();

    secondPageRequest.resolve(responseFor("Nala", 21));
    expect(await screen.findByRole("heading", { name: "Nala" })).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    scrollSpy.mockRestore();
  });
});
