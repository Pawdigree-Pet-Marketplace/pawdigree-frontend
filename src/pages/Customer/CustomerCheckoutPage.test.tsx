import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCart, type CartItem } from "../../context/CartContext";
import { customerAuthenticatedFetch } from "../../services/customerAuthenticatedFetch";
import {
  createCheckoutOrder,
  type CustomerOrder,
} from "../../services/orders/orderApi";
import CustomerCheckoutPage from "./CustomerCheckoutPage";

vi.mock("../../context/CartContext", () => ({
  useCart: vi.fn(),
}));

vi.mock("../../services/orders/orderApi", () => ({
  createCheckoutOrder: vi.fn(),
}));

vi.mock("../../services/customerAuthenticatedFetch", () => ({
  customerAuthenticatedFetch: vi.fn(),
}));

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({
    default: () => <nav aria-label="Customer navigation" />,
  }),
);

const cartItem: CartItem = {
  id: 1,
  item_type: "product",
  product_id: 8,
  pet_id: null,
  name: "Travel Bowl",
  business_name: "Paw Supplies",
  image: null,
  unit_price: "12500.00",
  quantity: 2,
  line_total: "25000.00",
  available: true,
  issue: null,
  max_quantity: 10,
};

const createdOrder: CustomerOrder = {
  id: 42,
  status: "PENDING_PAYMENT",
  items_subtotal: "25000.00",
  total_amount: "25000.00",
  expires_at: "2026-11-28T15:30:00Z",
  shipping_name: "Alex Customer",
  shipping_phone: "+256700000000",
  shipping_address: "12 Market Road",
  shipping_city_district: "Kampala, Entebbe",
  notes: "Call on arrival",
  created_at: "2026-11-28T15:10:00Z",
  vendor_orders: [],
};

function PaymentDestination() {
  const location = useLocation();

  return (
    <output data-testid="payment-location">
      {JSON.stringify({
        pathname: location.pathname,
        search: location.search,
        state: location.state,
      })}
    </output>
  );
}

function renderCheckout(
  initialEntry:
    | string
    | { pathname: string; state: unknown } = "/customer/checkout",
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/customer/checkout" element={<CustomerCheckoutPage />} />
        <Route
          path="/customer/payment"
          element={<PaymentDestination />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/Full Name/), {
    target: { value: "Alex Customer" },
  });
  fireEvent.change(screen.getByLabelText(/Phone Number/), {
    target: { value: "+256700000000" },
  });
  fireEvent.change(screen.getByLabelText(/District/), {
    target: { value: "Kampala" },
  });
  fireEvent.change(screen.getByLabelText(/City \/ Town/), {
    target: { value: "Entebbe" },
  });
  fireEvent.change(screen.getByLabelText(/Delivery Address/), {
    target: { value: "12 Market Road" },
  });
}

beforeEach(() => {
  vi.mocked(customerAuthenticatedFetch).mockResolvedValue({
    ok: true,
    json: async () => ({
      first_name: "Alex",
      last_name: "Customer",
      phone: "+256700000000",
      delivery_address: "",
      delivery_city_district: "",
      delivery_instructions: "",
    }),
  } as Response);
  vi.mocked(useCart).mockReturnValue({
    cartItems: [cartItem],
    addToCart: vi.fn(),
    addPetToCart: vi.fn(),
    updateQuantity: vi.fn(),
    removeFromCart: vi.fn(),
    clearCart: vi.fn(),
    refreshCart: vi.fn(),
    cartCount: 2,
    cartTotal: "25000.00",
    hasUnavailableItems: false,
    loading: false,
    error: null,
    clearError: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CustomerCheckoutPage order creation", () => {
  it("restores delivery details returned from order review", async () => {
    renderCheckout({
      pathname: "/customer/checkout",
      state: {
        deliveryInformation: {
          shipping_name: "Saved Recipient",
          shipping_phone: "+256711111111",
          shipping_city_district: "Kampala, Entebbe",
          shipping_address: "12 Market Road",
          notes: "Call on arrival",
        },
      },
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/Full Name/)).toHaveValue("Saved Recipient");
      expect(screen.getByLabelText(/Phone Number/)).toHaveValue(
        "+256711111111",
      );
    });
    expect(screen.getByLabelText(/District/)).toHaveValue("Kampala");
    expect(screen.getByLabelText(/City \/ Town/)).toHaveValue("Entebbe");
    expect(screen.getByLabelText(/Delivery Address/)).toHaveValue(
      "12 Market Road",
    );
    expect(screen.getByLabelText(/Additional Delivery Instructions/)).toHaveValue(
      "Call on arrival",
    );
  });

  it("prefills saved name and phone without replacing edits made while loading", async () => {
    let resolveProfile!: (response: Response) => void;
    vi.mocked(customerAuthenticatedFetch).mockReturnValue(
      new Promise((resolve) => {
        resolveProfile = resolve;
      }),
    );

    renderCheckout();
    const nameField = screen.getByLabelText(/Full Name/);
    const phoneField = screen.getByLabelText(/Phone Number/);
    fireEvent.change(nameField, { target: { value: "Manual Name" } });
    fireEvent.change(phoneField, { target: { value: "+256711111111" } });

    resolveProfile({
      ok: true,
      json: async () => ({
        first_name: "Alex",
        last_name: "Customer",
        phone: "+256700000000",
        delivery_address: "",
        delivery_city_district: "",
        delivery_instructions: "",
      }),
    } as Response);

    await waitFor(() => {
      expect(nameField).toHaveValue("Manual Name");
      expect(phoneField).toHaveValue("+256711111111");
    });
  });

  it("prefills available account details and leaves unavailable delivery fields empty", async () => {
    renderCheckout();

    await waitFor(() => {
      expect(screen.getByLabelText(/Full Name/)).toHaveValue("Alex Customer");
      expect(screen.getByLabelText(/Phone Number/)).toHaveValue(
        "+256700000000",
      );
    });
    expect(screen.getByLabelText("District *")).toHaveValue("");
    expect(screen.getByLabelText("City / Town *")).toHaveValue("");
    expect(screen.getByLabelText("Delivery Address *")).toHaveValue("");
  });

  it("keeps the form usable when profile fields are missing", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        first_name: "",
        last_name: "",
        phone: "",
        delivery_address: "",
        delivery_city_district: "",
        delivery_instructions: "",
      }),
    } as Response);

    renderCheckout();

    await waitFor(() => {
      expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
        "/api/auth/profile/",
      );
    });
    expect(screen.getByLabelText(/Full Name/)).toHaveValue("");
    expect(screen.getByLabelText(/Phone Number/)).toHaveValue("");
    expect(screen.getByRole("button", { name: "Continue to Payment" })).toBeEnabled();
  });

  it("creates the backend order before navigating with its ID", async () => {
    let resolveOrder!: (order: CustomerOrder) => void;
    vi.mocked(createCheckoutOrder).mockReturnValue(
      new Promise((resolve) => {
        resolveOrder = resolve;
      }),
    );

    renderCheckout();
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Continue to Payment" }));

    expect(createCheckoutOrder).toHaveBeenCalledWith({
      shipping_name: "Alex Customer",
      shipping_phone: "+256700000000",
      shipping_city_district: "Kampala, Entebbe",
      shipping_address: "12 Market Road",
      notes: "",
    });
    expect(
      screen.getByRole("button", { name: "Creating your order..." }),
    ).toBeDisabled();
    expect(screen.queryByTestId("payment-location")).not.toBeInTheDocument();

    resolveOrder(createdOrder);

    await waitFor(() => {
      expect(screen.getByTestId("payment-location")).toHaveTextContent(
        '"pathname":"/customer/payment","search":"?order_id=42"',
      );
    });
  });

  it("shows backend stock errors and stays on checkout", async () => {
    vi.mocked(createCheckoutOrder).mockRejectedValue(
      new Error("items: Only 1 of Travel Bowl left in stock."),
    );

    renderCheckout();
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Continue to Payment" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "items: Only 1 of Travel Bowl left in stock.",
    );
    expect(screen.queryByTestId("payment-location")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to Payment" }),
    ).toBeEnabled();
  });

  it("does not submit duplicate order requests", async () => {
    let resolveOrder!: (order: CustomerOrder) => void;
    vi.mocked(createCheckoutOrder).mockReturnValue(
      new Promise((resolve) => {
        resolveOrder = resolve;
      }),
    );

    const { container } = renderCheckout();
    fillRequiredFields();
    const form = container.querySelector("form");
    if (!form) throw new Error("Checkout form was not rendered.");

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(createCheckoutOrder).toHaveBeenCalledTimes(1);

    resolveOrder(createdOrder);
    await waitFor(() => {
      expect(screen.getByTestId("payment-location")).toBeInTheDocument();
    });
  });
});
