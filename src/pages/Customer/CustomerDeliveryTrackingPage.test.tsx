import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import CustomerDeliveryTrackingPage from "./CustomerDeliveryTrackingPage";
import {
  getCustomerOrderById,
  type CustomerOrder,
} from "../../services/orders/orderApi";
import { fetchPet } from "../../services/petsApi";

vi.mock("../../services/orders/orderApi", () => ({
  getCustomerOrderById: vi.fn(),
}));

vi.mock("../../services/petsApi", () => ({
  fetchPet: vi.fn(),
}));

vi.mock(
  "../../components/navigation/CustomerDashboardNav/CustomerDashboardNav",
  () => ({ default: () => <nav aria-label="Customer navigation" /> }),
);

const order: CustomerOrder = {
  id: 42,
  status: "PAID",
  items_subtotal: "145000.00",
  total_amount: "145000.00",
  expires_at: null,
  shipping_name: "Alex Customer",
  shipping_phone: "+256700000000",
  shipping_address: "12 Market Road",
  shipping_city_district: "Wakiso, Entebbe",
  notes: "Call on arrival",
  created_at: "2026-11-29T08:00:00Z",
  vendor_orders: [
    {
      id: 101,
      business_id: 5,
      business_name: "Paw Haven",
      status: "PROCESSING",
      status_history: [
        { status: "PAID", created_at: "2026-11-29T08:30:00Z" },
        { status: "PROCESSING", created_at: "2026-11-29T09:00:00Z" },
      ],
      items: [
        {
          id: 1,
          item_type: "pet",
          product_id: null,
          pet_id: 7,
          name: "Milo",
          quantity: 1,
          unit_price: "120000.00",
          subtotal: "120000.00",
        },
      ],
    },
    {
      id: 102,
      business_id: 6,
      business_name: "Paw Supplies",
      status: "SHIPPED",
      status_history: [
        { status: "PAID", created_at: "2026-11-29T08:30:00Z" },
        { status: "PROCESSING", created_at: "2026-11-29T09:00:00Z" },
        { status: "SHIPPED", created_at: "2026-11-29T10:00:00Z" },
      ],
      items: [
        {
          id: 2,
          item_type: "product",
          product_id: 15,
          pet_id: null,
          name: "Travel Bowl",
          quantity: 2,
          unit_price: "12500.00",
          subtotal: "25000.00",
        },
      ],
    },
    {
      id: 103,
      business_id: 7,
      business_name: "Happy Tails",
      status: "DELIVERED",
      items: [],
    },
    {
      id: 104,
      business_id: 8,
      business_name: "Cancelled Vendor",
      status: "CANCELLED",
      items: [],
    },
  ],
};

function renderTracking(path = "/customer/tracking/42") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/customer/tracking"
          element={<CustomerDeliveryTrackingPage />}
        />
        <Route
          path="/customer/tracking/:orderId"
          element={<CustomerDeliveryTrackingPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(getCustomerOrderById).mockResolvedValue(order);
  vi.mocked(fetchPet).mockResolvedValue({
    pet_id: 7,
    name: "Milo",
    listing_type: "SALE",
    species: "Dog",
    age: 12,
    gender: "MALE",
    images: [
      {
        image_id: 4,
        image: "/media/pets/milo.jpg",
        is_primary: true,
        position: 0,
      },
    ],
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 15,
          name: "Travel Bowl",
          price: "12500.00",
          category: 1,
          category_name: "Accessories",
          is_available: true,
          business_name: "Paw Supplies",
          main_image: "/media/products/travel-bowl.jpg",
          images: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("CustomerDeliveryTrackingPage", () => {
  it("loads the order and displays actual fulfillment statuses and delivery data", async () => {
    renderTracking();

    expect(await screen.findByRole("heading", { name: "Order #42" }))
      .toBeInTheDocument();
    expect(screen.getAllByText("Processing").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Shipped").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Delivered").length).toBeGreaterThan(0);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Alex Customer")).toBeInTheDocument();
    expect(screen.getByText("+256700000000")).toBeInTheDocument();
    expect(screen.getByText("Wakiso, Entebbe")).toBeInTheDocument();
    expect(screen.getByText("12 Market Road")).toBeInTheDocument();
    expect(screen.getByText("Call on arrival")).toBeInTheDocument();
    expect(screen.getByText("Milo")).toBeInTheDocument();
    expect(screen.getByText("Travel Bowl")).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: "Milo" }))
      .toHaveAttribute("src", expect.stringContaining("/media/pets/milo.jpg"));
    expect(await screen.findByRole("img", { name: "Travel Bowl" }))
      .toHaveAttribute(
        "src",
        expect.stringContaining("/media/products/travel-bowl.jpg"),
      );
    expect(fetchPet).toHaveBeenCalledWith("7");
    expect(
      screen.getByText(/Courier locations and live delivery estimates are not provided/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/ETA:|courier location:/i)).not.toBeInTheDocument();
    expect(getCustomerOrderById).toHaveBeenCalledWith(42);
    expect(
      screen.getByRole("link", { name: "Payment Receipt" }),
    ).toHaveAttribute("href", "/customer/receipt/42");
  });

  it("asks the customer to select an order when no order ID is present", () => {
    renderTracking("/customer/tracking");

    expect(
      screen.getByRole("heading", { name: "Choose an order to track" }),
    ).toBeInTheDocument();
    expect(getCustomerOrderById).not.toHaveBeenCalled();
  });

  it("uses Pawdigree item icons when vendor images are missing or invalid", async () => {
    vi.mocked(fetchPet).mockResolvedValue({
      pet_id: 7,
      name: "Milo",
      listing_type: "SALE",
      species: "Dog",
      age: 12,
      gender: "MALE",
      images: [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: 15,
            name: "Travel Bowl",
            price: "12500.00",
            category: 1,
            category_name: "Accessories",
            is_available: true,
            business_name: "Paw Supplies",
            main_image: "https://cdn.pawdigree.test/missing.jpg",
            images: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );
    renderTracking();

    const petFallback = await screen.findByRole("img", {
      name: "Milo placeholder image",
    });
    expect(petFallback.getAttribute("src")).toContain("dogs.jpg");

    fireEvent.error(
      await screen.findByRole("img", { name: "Travel Bowl" }),
    );

    const productFallback = screen.getByRole("img", {
      name: "Travel Bowl placeholder image",
    });
    expect(productFallback.getAttribute("src")).toContain("accessories.jpg");
  });
});
