import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fetchProduct } from "../../services/publicMerchandiseApi";
import { ComparisonProvider } from "../../context/ComparisonContext";
import { FeedbackProvider } from "../../components/feedback";
import ComparisonTray from "../../components/comparison/ComparisonTray";
import ProductDetailsPage from "./ProductDetailsPage";

vi.mock("../../services/publicMerchandiseApi", () => ({
  fetchProduct: vi.fn(),
}));

vi.mock("../../components/cart/AddToCartButton", () => ({
  default: () => (
    <div>
      <button type="button" className="add-to-cart-button">
        Add to Cart
      </button>
    </div>
  ),
}));

const product = {
  id: 42,
  name: "Cozy pet bed",
  price: "45000.00",
  category: 3,
  category_name: "Beds",
  is_available: true,
  business_name: "Paws Corner",
  main_image: "https://example.test/bed-main.jpg",
  description: "A soft bed for small pets.",
  images: [
    { id: 1, image: "https://example.test/bed-main.jpg", alt_text: "Main", display_order: 0 },
    { id: 2, image: "https://example.test/bed-side.jpg", alt_text: "Side", display_order: 1 },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/merchandise/42"]}>
      <FeedbackProvider>
      <ComparisonProvider>
        <Routes>
          <Route path="/merchandise/:productId" element={<ProductDetailsPage />} />
        </Routes>
        <ComparisonTray />
      </ComparisonProvider>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

describe("ProductDetailsPage", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    localStorage.clear();
  });

  it("loads product details, gallery images, availability, and cart action by ID", async () => {
    vi.mocked(fetchProduct).mockResolvedValue(product);
    renderPage();

    expect(await screen.findByRole("heading", { name: "Cozy pet bed" })).toBeInTheDocument();
    expect(fetchProduct).toHaveBeenCalledWith("42");
    expect(screen.getByText("A soft bed for small pets.")).toBeInTheDocument();
    expect(screen.getByText("UGX 45,000")).toBeInTheDocument();
    expect(screen.getByText("Paws Corner")).toBeInTheDocument();
    expect(screen.getByText("In stock")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to Cart" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "View product photo 2" }));
    await waitFor(() => expect(screen.getByRole("img", { name: "Cozy pet bed" })).toHaveAttribute("src", "https://example.test/bed-side.jpg"));
  });

  it("prevents adding an unavailable product to the cart", async () => {
    vi.mocked(fetchProduct).mockResolvedValue({ ...product, is_available: false });
    renderPage();

    expect(await screen.findByText("Currently unavailable")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Out of stock" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Add to Cart" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add Cozy pet bed to comparison" }),
    ).toBeInTheDocument();
  });

  it("adds and removes a guest product from comparison beside the cart action", async () => {
    vi.mocked(fetchProduct).mockResolvedValue(product);
    renderPage();

    await screen.findByRole("heading", { name: "Cozy pet bed" });

    const vendor = screen.getByText("Paws Corner").closest(".product-detail-vendor");
    const actionRow = document.querySelector(".product-detail-primary-actions");
    expect(vendor?.nextElementSibling).toBe(actionRow);

    const cartButton = screen.getByRole("button", { name: "Add to Cart" });
    const comparisonButton = screen.getByRole("button", {
      name: "Add Cozy pet bed to comparison",
    });
    expect(cartButton.parentElement?.parentElement).toBe(actionRow);
    expect(comparisonButton.parentElement?.parentElement).toBe(actionRow);
    expect(cartButton).toHaveClass("add-to-cart-button");
    expect(comparisonButton).toHaveClass(
      "pw-btn",
      "pw-btn--primary",
      "detail-comparison-button",
    );
    const cartStyle = window.getComputedStyle(cartButton);
    const comparisonStyle = window.getComputedStyle(comparisonButton);
    for (const property of [
      "width",
      "height",
      "minHeight",
      "padding",
      "borderRadius",
      "fontSize",
      "fontWeight",
      "lineHeight",
    ] as const) {
      expect(comparisonStyle[property]).toBe(cartStyle[property]);
    }

    fireEvent.click(comparisonButton);

    const selectedButton = document.querySelector(
      ".product-detail-primary-actions .detail-comparison-button",
    );
    expect(selectedButton).toHaveAttribute("aria-pressed", "true");
    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByRole("status")).toHaveTextContent("1 of 3 selected");
    expect(within(tray).getByText("Cozy pet bed")).toBeInTheDocument();
    expect(tray.querySelector(".comparison-tray__image")).toHaveAttribute(
      "src",
      product.main_image,
    );

    fireEvent.click(selectedButton as HTMLButtonElement);
    expect(
      screen.queryByRole("complementary", {
        name: "Listing comparison tray",
      }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem("pawdigree:comparison")).toBeNull();
  });

  it("shows the not-found state for a missing product", async () => {
    vi.mocked(fetchProduct).mockRejectedValue(new Error("detail: Not found."));
    renderPage();

    expect(await screen.findByRole("heading", { name: "Product not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse merchandise" })).toHaveAttribute("href", "/merchandise");
  });
});
