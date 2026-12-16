import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import VendorEditPetListing from "./VendorEditPetListing";
import { FeedbackProvider } from "../../components/feedback";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";

vi.mock("../../services/api", () => ({ default: "http://api.test" }));
vi.mock("../../services/vendorAuthenticatedFetch", () => ({
  vendorAuthenticatedFetch: vi.fn(),
}));
vi.mock("../../services/vendorBusinessStore", () => ({
  useVendorBusiness: () => null,
}));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("../../components/BackButton/BackButton", () => ({
  default: ({ label }: { label: string }) => (
    <a href="/vendor/listings">{label}</a>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VendorEditPetListing photo viewer", () => {
  it("keeps carousel controls open, supports arrow keys, traps focus, and restores it on Escape", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockImplementation(async (input) => {
      if (String(input).includes("/api/businesses/")) {
        return new Response(
          JSON.stringify([{ id: "business-1", name: "Paws" }]),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify([
          {
            pet_id: 42,
            name: "Milo",
            species: "Dog",
            age: 2,
            gender: "MALE",
            size: "MEDIUM",
            listing_type: "ADOPTION",
            business: "business-1",
            images: [
              { id: 1, image: "https://images.test/milo-1.jpg" },
              { id: 2, image: "https://images.test/milo-2.jpg" },
            ],
          },
        ]),
        { status: 200 },
      );
    });

    render(
      <MemoryRouter initialEntries={["/vendor/edit-pet/42"]}>
        <FeedbackProvider>
          <Routes>
            <Route
              path="/vendor/edit-pet/:petId"
              element={<VendorEditPetListing />}
            />
          </Routes>
        </FeedbackProvider>
      </MemoryRouter>,
    );

    const imageTrigger = await screen.findByRole("button", {
      name: "Existing pet photo 1",
    });
    imageTrigger.focus();
    fireEvent.click(imageTrigger);
    const dialog = screen.getByRole("dialog", { name: "Pet photo carousel" });
    expect(
      screen.getByRole("button", { name: "Close photo viewer" }),
    ).toHaveFocus();
    expect(
      screen.getByRole("img", { name: "Pet photo 1 of 2" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(
      screen.getByRole("dialog", { name: "Pet photo carousel" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Pet photo 2 of 2" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(
      screen.getByRole("img", { name: "Pet photo 1 of 2" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Pet photo carousel" }),
    ).not.toBeInTheDocument();
    expect(imageTrigger).toHaveFocus();
    expect(dialog).not.toBeInTheDocument();
  });
});
