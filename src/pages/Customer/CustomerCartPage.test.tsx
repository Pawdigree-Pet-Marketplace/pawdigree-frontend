import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import CustomerCartPage from "./CustomerCartPage";

vi.mock("../../hooks/useSession", () => ({ default: () => false }));
vi.mock("../../context/CartContext", () => ({
  useCart: () => ({
    cartItems: [
      {
        id: 1, item_type: "product", product_id: 1, pet_id: null, name: "Travel Bowl",
        business_name: "Paw Shop", image: null, unit_price: "10000", quantity: 1,
        line_total: "10000", available: true, issue: null, max_quantity: 5,
      },
      {
        id: 2, item_type: "pet", product_id: null, pet_id: 2, name: "Milo",
        business_name: "Pet Shop", image: null, unit_price: "100000", quantity: 1,
        line_total: "100000", available: true, issue: null, max_quantity: 1,
      },
    ],
    updateQuantity: vi.fn(), removeFromCart: vi.fn(), clearCart: vi.fn(),
    cartCount: 1, cartTotal: "10000", hasUnavailableItems: false, loading: false, error: null,
  }),
}));

function DestinationProbe() {
  const location = useLocation();
  return <output data-testid="login-state">{JSON.stringify(location.state)}</output>;
}

function NavigationDestination() {
  const location = useLocation();
  return <output data-testid="destination">{location.pathname}</output>;
}

afterEach(() => vi.clearAllMocks());

describe("anonymous cart checkout links", () => {
  it("preserves checkout as the destination for both login and registration", () => {
    render(
      <MemoryRouter initialEntries={["/customer/cart"]}>
        <Routes>
          <Route path="/customer/cart" element={<CustomerCartPage />} />
          <Route path="/login" element={<DestinationProbe />} />
          <Route path="/registration" element={<DestinationProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("link", { name: "Log In to Checkout" }));
    expect(screen.getByTestId("login-state")).toHaveTextContent('"pathname":"/customer/checkout"');
  });

  it("shows exactly two Continue Shopping links under their category sections", () => {
    render(
      <MemoryRouter initialEntries={["/customer/cart"]}>
        <Routes>
          <Route path="/customer/cart" element={<CustomerCartPage />} />
          <Route path="/explore-pets" element={<NavigationDestination />} />
          <Route path="/merchandise" element={<NavigationDestination />} />
        </Routes>
      </MemoryRouter>,
    );

    const continueLinks = screen.getAllByRole("link", {
      name: "Continue Shopping",
    });
    expect(continueLinks).toHaveLength(2);

    const petsSection = screen.getByRole("region", { name: "Pet Sales" });
    const merchandiseSection = screen.getByRole("region", {
      name: "Merchandise",
    });
    expect(
      within(petsSection).getByRole("link", { name: "Continue Shopping" }),
    ).toHaveAttribute("href", "/explore-pets");
    expect(
      within(merchandiseSection).getByRole("link", {
        name: "Continue Shopping",
      }),
    ).toHaveAttribute("href", "/merchandise");

    fireEvent.click(
      within(petsSection).getByRole("link", { name: "Continue Shopping" }),
    );
    expect(screen.getByTestId("destination")).toHaveTextContent("/explore-pets");
  });

  it("navigates from the Merchandise section to the merchandise catalogue", () => {
    render(
      <MemoryRouter initialEntries={["/customer/cart"]}>
        <Routes>
          <Route path="/customer/cart" element={<CustomerCartPage />} />
          <Route path="/merchandise" element={<NavigationDestination />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(
      within(
        screen.getByRole("region", { name: "Merchandise" }),
      ).getByRole("link", { name: "Continue Shopping" }),
    );
    expect(screen.getByTestId("destination")).toHaveTextContent("/merchandise");
  });

  it("preserves Clear Cart and checkout actions after removing the generic link", () => {
    render(
      <MemoryRouter initialEntries={["/customer/cart"]}>
        <Routes>
          <Route path="/customer/cart" element={<CustomerCartPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("button", { name: "Clear Cart" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Log In to Checkout" }),
    ).toBeInTheDocument();
  });
});
