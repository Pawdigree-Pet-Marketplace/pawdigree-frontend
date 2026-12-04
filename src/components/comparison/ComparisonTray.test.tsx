import { afterEach, describe, expect, it } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ComparisonProvider } from "../../context/ComparisonContext";
import ComparisonTray from "./ComparisonTray";
import DetailComparisonButton from "./DetailComparisonButton";

function SelectionControls() {
  return (
    <div>
      <DetailComparisonButton
        listingType="product"
        listingId={1}
        listingName="Collar"
        listingImage="https://images.test/collar.jpg"
        className="comparison-test-button"
      />
      <DetailComparisonButton listingType="product" listingId={2} listingName="Lead" className="comparison-test-button" />
      <DetailComparisonButton listingType="product" listingId={3} listingName="Harness" className="comparison-test-button" />
      <DetailComparisonButton listingType="product" listingId={4} listingName="Rope" className="comparison-test-button" />
      <DetailComparisonButton
        listingType="service"
        listingId={5}
        listingName="Gentle grooming"
        className="comparison-test-button"
      />
      <DetailComparisonButton
        listingType="pet"
        listingId={6}
        listingName="Milo"
        petListingSubtype="SALE"
        className="comparison-test-button"
      />
      <DetailComparisonButton
        listingType="pet"
        listingId={7}
        listingName="Luna"
        petListingSubtype="ADOPTION"
        className="comparison-test-button"
      />
    </div>
  );
}

function renderComparisonJourney() {
  return render(
    <MemoryRouter initialEntries={["/merchandise"]}>
      <ComparisonProvider>
        <Routes>
          <Route path="/compare" element={<h1>Comparison page</h1>} />
          <Route path="*" element={<h1>Guest browse page</h1>} />
        </Routes>
        <SelectionControls />
        <ComparisonTray />
      </ComparisonProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("ComparisonTray", () => {
  it("appears after selection, shows names and count, and disables viewing one listing", () => {
    renderComparisonJourney();

    expect(
      screen.getByRole("heading", { name: "Guest browse page" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("complementary", { name: "Listing comparison tray" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add Collar to comparison" }),
    );

    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByRole("status")).toHaveTextContent("1 of 3 selected");
    expect(within(tray).getByText("Collar")).toBeInTheDocument();
    expect(tray.querySelector(".comparison-tray__image")).toHaveAttribute(
      "src",
      "https://images.test/collar.jpg",
    );
    expect(
      within(tray).getByRole("button", { name: "View comparison" }),
    ).toBeDisabled();
  });

  it("supports selecting with the keyboard", async () => {
    const user = userEvent.setup();
    renderComparisonJourney();

    const button = screen.getByRole("button", {
      name: "Add Collar to comparison",
    });
    button.focus();
    await user.keyboard(" ");

    expect(
      document.querySelector(".comparison-test-button.detail-comparison-button"),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("removes one selection and clears all remaining selections", async () => {
    renderComparisonJourney();

    fireEvent.click(
      screen.getByRole("button", { name: "Add Collar to comparison" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Add Lead to comparison" }),
    );

    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByRole("button", { name: "View comparison" }))
      .toBeEnabled();

    fireEvent.click(
      within(tray).getByRole("button", { name: "View comparison" }),
    );
    expect(
      screen.getByRole("heading", { name: "Comparison page" }),
    ).toBeInTheDocument();

    fireEvent.click(
      within(tray).getByRole("button", {
        name: "Remove Collar from comparison",
      }),
    );

    expect(within(tray).getByRole("status")).toHaveTextContent("1 of 3 selected");
    expect(within(tray).queryByText("Collar")).not.toBeInTheDocument();
    expect(within(tray).getByText("Lead")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add Collar to comparison" }),
    ).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(within(tray).getByRole("button", { name: "Clear" }));
    expect(
      screen.queryByRole("complementary", { name: "Listing comparison tray" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(localStorage.getItem("pawdigree:comparison")).toBeNull(),
    );
  });

  it("opens comparison with three selections and rejects a fourth", () => {
    renderComparisonJourney();

    for (const name of ["Collar", "Lead", "Harness"]) {
      fireEvent.click(
        screen.getByRole("button", { name: `Add ${name} to comparison` }),
      );
    }

    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByRole("status")).toHaveTextContent("3 of 3 selected");
    expect(within(tray).getByText("Maximum reached")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add Rope to comparison" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("up to 3");
    expect(
      screen.getByRole("button", { name: "Add Rope to comparison" }),
    ).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(
      within(tray).getByRole("button", { name: "View comparison" }),
    );
    expect(screen.getByRole("heading", { name: "Comparison page" }))
      .toBeInTheDocument();
  });

  it("rejects mixing listing categories through the selection control", () => {
    renderComparisonJourney();

    fireEvent.click(
      screen.getByRole("button", { name: "Add Collar to comparison" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add Gentle grooming to comparison",
      }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("same type");
    expect(
      screen.getByRole("button", {
        name: "Add Gentle grooming to comparison",
      }),
    ).toHaveAttribute("aria-pressed", "false");
  });
});
