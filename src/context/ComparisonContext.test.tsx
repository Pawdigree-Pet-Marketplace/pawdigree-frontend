import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ComparisonProvider,
  useComparison,
} from "./ComparisonContext";
import {
  enforceSelectionRules,
  type SelectedComparisonListing,
} from "./comparisonSelection";

const STORAGE_KEY = "pawdigree:comparison";

function ComparisonSnapshot() {
  const {
    selectedListings,
    error,
    canCompare,
    addListing,
    removeListing,
    clearComparison,
  } = useComparison();

  return (
    <div>
      <p data-testid="selected">
        {selectedListings.map(({ listing_id }) => listing_id).join(",")}
      </p>
      <p data-testid="can-compare">{String(canCompare)}</p>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => addListing("product", 1)}>Add product 1</button>
      <button onClick={() => addListing("product", 2)}>Add product 2</button>
      <button onClick={() => addListing("product", 3)}>Add product 3</button>
      <button onClick={() => addListing("product", 4)}>Add product 4</button>
      <button onClick={() => addListing("service", 2)}>Add service</button>
      <button onClick={() => addListing("pet", 1, "SALE")}>Add sale pet</button>
      <button onClick={() => addListing("pet", 2, "ADOPTION")}>
        Add adoption pet
      </button>
      <button onClick={() => removeListing(1)}>Remove listing 1</button>
      <button onClick={clearComparison}>Clear comparison</button>
    </div>
  );
}

function renderProvider() {
  return render(
    <ComparisonProvider>
      <ComparisonSnapshot />
    </ComparisonProvider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("ComparisonProvider", () => {
  it("adds selections, persists only IDs and type, and allows comparison after two", async () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Add product 1" }));
    expect(screen.getByTestId("can-compare")).toHaveTextContent("false");
    fireEvent.click(screen.getByRole("button", { name: "Add product 2" }));

    expect(screen.getByTestId("selected")).toHaveTextContent("1,2");
    expect(screen.getByTestId("can-compare")).toHaveTextContent("true");
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null")).toEqual({
        listing_type: "product",
        listing_ids: [1, 2],
      });
    });
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("price");
    expect(localStorage.getItem(STORAGE_KEY)).not.toContain("description");
  });

  it("prevents duplicates, mixed types, and selections beyond three", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Add product 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Add product 1" }));
    expect(screen.getByRole("alert")).toHaveTextContent("already selected");
    expect(screen.getByTestId("selected")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(screen.getByRole("alert")).toHaveTextContent("same type");
    expect(screen.getByTestId("selected")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "Add product 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Add product 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Add product 4" }));
    expect(screen.getByRole("alert")).toHaveTextContent("up to 3");
    expect(screen.getByTestId("selected")).toHaveTextContent("1,2,3");
  });

  it("prevents sale and adoption pets from being mixed", () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Add sale pet" }));
    fireEvent.click(screen.getByRole("button", { name: "Add adoption pet" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sale and adoption pets cannot be compared together.",
    );
    expect(screen.getByTestId("selected")).toHaveTextContent("1");
  });

  it("removes a selection and clears all persisted selections", async () => {
    renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Add product 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Add product 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove listing 1" }));
    expect(screen.getByTestId("selected")).toHaveTextContent("2");

    fireEvent.click(screen.getByRole("button", { name: "Clear comparison" }));
    expect(screen.getByTestId("selected")).toBeEmptyDOMElement();
    await waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
  });

  it("discards malformed or incompatible persisted selections", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        listing_type: "pet",
        listing_ids: [1, 2],
        pet_listing_subtype: "SALE",
        description: "must not persist",
      }),
    );
    const { unmount } = renderProvider();
    expect(screen.getByTestId("selected")).toHaveTextContent("1,2");
    unmount();

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        listing_type: "product",
        listing_ids: [1, 1],
      }),
    );
    renderProvider();
    expect(screen.getByTestId("selected")).toBeEmptyDOMElement();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("requires at least two listings before comparison can proceed", () => {
    const one: SelectedComparisonListing[] = [
      { listing_type: "product", listing_id: 1 },
    ];
    expect(enforceSelectionRules(one)).toEqual({
      allowed: false,
      reason: "Select at least 2 listings to compare.",
    });
    expect(
      enforceSelectionRules([
        ...one,
        { listing_type: "product", listing_id: 2 },
      ]),
    ).toEqual({ allowed: true, reason: null });
  });
});
