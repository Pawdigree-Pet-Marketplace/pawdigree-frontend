import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import CustomerPetCataloguePage from "./CustomerPetCataloguePage";
import { apiRequest } from "../../services/api";

vi.mock("../../services/api", () => ({ apiRequest: vi.fn() }));
vi.mock("../../components/navigation/CustomerDashboardNav/CustomerDashboardNav", () => ({ default: () => <nav>Customer navigation</nav> }));

function RouteSearch() {
  return <output data-testid="route-search">{useLocation().search}</output>;
}

function renderCatalogue() {
  return rtlRender(
    <MemoryRouter initialEntries={["/pets?search=dog&listing_type=ADOPTION"]}>
      <CustomerPetCataloguePage />
      <RouteSearch />
    </MemoryRouter>,
  );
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
  });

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
});
