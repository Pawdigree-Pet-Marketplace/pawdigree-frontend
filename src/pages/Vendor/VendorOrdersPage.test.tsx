import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render as testingRender,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import VendorOrdersPage from "./VendorOrdersPage";
import {
  fetchVendorOrders,
  updateVendorOrderStatus,
} from "../../services/vendorOrdersApi";
import {
  fetchVendorBookings,
  updateVendorBookingStatus,
} from "../../services/bookings/vendorBookingApi";
import { FeedbackProvider } from "../../components/feedback";

const state = vi.hoisted(() => ({
  activeBusiness: null as null | {
    id: string;
    name: string;
    business_type: string;
  },
  businesses: [] as { id: string; name: string; business_type: string }[],
}));

vi.mock("../../services/vendorBusinessStore", () => ({
  useVendorBusiness: () => state.activeBusiness,
  useVendorBusinesses: () => ({
    businesses: state.businesses,
    loading: false,
    error: "",
  }),
}));
vi.mock("../../services/vendorOrdersApi", () => ({
  fetchVendorOrders: vi.fn(),
  updateVendorOrderStatus: vi.fn(),
}));
vi.mock("../../services/bookings/vendorBookingApi", () => ({
  fetchVendorBookings: vi.fn(),
  updateVendorBookingStatus: vi.fn(),
}));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));

const order = (
  id: number,
  businessName: string,
  itemType: "product" | "pet",
) => ({
  id,
  order_id: id + 100,
  business_name: businessName,
  status: "PAID" as const,
  shipping_name: "Customer",
  shipping_phone: "0700000000",
  shipping_address: "Kampala",
  shipping_city_district: "Central",
  notes: "",
  items: [
    {
      id,
      item_type: itemType,
      quantity: itemType === "pet" ? null : 1,
      name: `Item ${id}`,
    },
  ],
  total: "50000",
  created_at: "2026-11-25T09:00:00Z",
  updated_at: "2026-11-25T09:00:00Z",
});

const booking = {
  booking_id: 77,
  customer_id: 9,
  customer_name: "Sam Customer",
  service_name: "Full grooming",
  start_at: "2026-12-01T09:00:00Z",
  end_at: "2026-12-01T10:00:00Z",
  status: "pending" as const,
  notes: "Please be gentle.",
  decision_reason: null,
  pet_type: "dog" as const,
  pet_name: "Biscuit",
  pet_breed: "Labrador",
  pet_age_months: 30,
  symptoms: "Itchy skin",
  created_at: "2026-11-25T09:00:00Z",
};

function render(ui: React.ReactElement) {
  return testingRender(<FeedbackProvider>{ui}</FeedbackProvider>);
}

afterEach(() => {
  cleanup();
  state.activeBusiness = null;
  state.businesses = [];
  vi.clearAllMocks();
});

describe("vendor business order and booking views", () => {
  it("limits a merchandise business to its own product orders", async () => {
    state.activeBusiness = {
      id: "store-1",
      name: "Jolly Treats",
      business_type: "PRODUCT_SELLER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
      order(2, "Pet House", "pet"),
    ]);
    render(<VendorOrdersPage />);

    expect(await screen.findByText("Order #101")).toBeInTheDocument();
    expect(screen.queryByText("Order #102")).not.toBeInTheDocument();
    expect(fetchVendorBookings).not.toHaveBeenCalled();
  });

  it("shows only pet-sale orders while leaving adoption in its separate workflow", async () => {
    state.activeBusiness = {
      id: "pets-1",
      name: "Pet House",
      business_type: "PET_SALE_ADOPTION",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
      order(2, "Pet House", "pet"),
    ]);
    render(<VendorOrdersPage />);

    expect(await screen.findByText("Order #102")).toBeInTheDocument();
    expect(screen.queryByText("Order #101")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Pet sale orders" }),
    ).toBeInTheDocument();
    expect(fetchVendorBookings).not.toHaveBeenCalled();
  });

  it("shows and updates bookings for a vendor with one service business", async () => {
    state.activeBusiness = {
      id: "service-1",
      name: "Paws Clinic",
      business_type: "SERVICE_PROVIDER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorBookings).mockResolvedValue([booking]);
    vi.mocked(updateVendorBookingStatus).mockResolvedValue({
      ...booking,
      status: "accepted",
    });
    render(<VendorOrdersPage />);

    expect(await screen.findByText("Full grooming")).toBeInTheDocument();
    expect(screen.getByText("Sam Customer")).toBeInTheDocument();
    expect(screen.getByText("Please be gentle.")).toBeInTheDocument();
    expect(screen.getByText("Biscuit")).toBeInTheDocument();
    expect(screen.getByText(/Itchy skin/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept booking" }));
    expect(
      await screen.findByRole("status", { name: "Booking updated" }),
    ).toHaveTextContent("Booking #77 accepted.");
    expect(updateVendorBookingStatus).toHaveBeenCalledWith(
      77,
      "accepted",
      undefined,
    );
    expect(fetchVendorOrders).not.toHaveBeenCalled();
  });

  it("hides bookings when multiple service businesses cannot be distinguished by the API", () => {
    state.activeBusiness = {
      id: "service-1",
      name: "Paws Clinic",
      business_type: "SERVICE_PROVIDER",
    };
    state.businesses = [
      state.activeBusiness,
      {
        id: "service-2",
        name: "Happy Groomers",
        business_type: "SERVICE_PROVIDER",
      },
    ];
    render(<VendorOrdersPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      /booking API does not include a business or service ID/i,
    );
    expect(fetchVendorBookings).not.toHaveBeenCalled();
  });

  it("requires confirmation to cancel an order and skips the API when cancelled", async () => {
    state.activeBusiness = {
      id: "store-1",
      name: "Jolly Treats",
      business_type: "PRODUCT_SELLER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
    ]);
    render(<VendorOrdersPage />);

    await screen.findByText("Order #101");
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    const dialog = screen.getByRole("alertdialog", {
      name: "Cancel this order?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(updateVendorOrderStatus).not.toHaveBeenCalled();
  });

  it("updates a routine order status directly without confirmation", async () => {
    state.activeBusiness = {
      id: "store-1",
      name: "Jolly Treats",
      business_type: "PRODUCT_SELLER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
    ]);
    vi.mocked(updateVendorOrderStatus).mockResolvedValue({
      ...order(1, "Jolly Treats", "product"),
      status: "PROCESSING",
    });
    render(<VendorOrdersPage />);

    await screen.findByText("Order #101");
    fireEvent.click(screen.getByRole("button", { name: "Start processing" }));
    await waitFor(() =>
      expect(updateVendorOrderStatus).toHaveBeenCalledWith(1, "PROCESSING"),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("status", { name: "Order updated" }),
    ).toHaveTextContent("Order #101 is now processing.");
  });

  it("keeps order update failures on the page and does not show a success toast", async () => {
    state.activeBusiness = {
      id: "store-1",
      name: "Jolly Treats",
      business_type: "PRODUCT_SELLER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
    ]);
    vi.mocked(updateVendorOrderStatus).mockRejectedValueOnce(
      new Error("Order update failed."),
    );
    render(<VendorOrdersPage />);

    await screen.findByText("Order #101");
    fireEvent.click(screen.getByRole("button", { name: "Start processing" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Order update failed.",
    );
    expect(
      screen.queryByRole("status", { name: "Order updated" }),
    ).not.toBeInTheDocument();
  });

  it("updates an order after destructive cancellation is confirmed", async () => {
    state.activeBusiness = {
      id: "store-1",
      name: "Jolly Treats",
      business_type: "PRODUCT_SELLER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorOrders).mockResolvedValue([
      order(1, "Jolly Treats", "product"),
    ]);
    vi.mocked(updateVendorOrderStatus).mockResolvedValue({
      ...order(1, "Jolly Treats", "product"),
      status: "CANCELLED",
    });
    render(<VendorOrdersPage />);

    await screen.findByText("Order #101");
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    fireEvent.click(
      within(
        screen.getByRole("alertdialog", { name: "Cancel this order?" }),
      ).getByRole("button", { name: "Cancel order" }),
    );
    await waitFor(() =>
      expect(updateVendorOrderStatus).toHaveBeenCalledWith(1, "CANCELLED"),
    );
    expect(
      await screen.findByRole("status", { name: "Order updated" }),
    ).toHaveTextContent("Order #101 is now cancelled.");
  });

  it("validates a non-empty booking decline reason and sends the trimmed reason", async () => {
    state.activeBusiness = {
      id: "service-1",
      name: "Paws Clinic",
      business_type: "SERVICE_PROVIDER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorBookings).mockResolvedValue([booking]);
    vi.mocked(updateVendorBookingStatus).mockResolvedValue({
      ...booking,
      status: "declined",
      decision_reason: "Schedule conflict",
    });
    render(<VendorOrdersPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Decline booking" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Decline this booking?",
    });
    const reason = within(dialog).getByRole("textbox", {
      name: "Reason for declining",
    });
    fireEvent.change(reason, { target: { value: "   " } });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Decline booking" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Enter a reason",
    );
    expect(updateVendorBookingStatus).not.toHaveBeenCalled();

    fireEvent.change(reason, { target: { value: "  Schedule conflict  " } });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Decline booking" }),
    );
    await waitFor(() =>
      expect(updateVendorBookingStatus).toHaveBeenCalledWith(
        77,
        "declined",
        "Schedule conflict",
      ),
    );
    expect(
      await screen.findByRole("status", { name: "Booking updated" }),
    ).toHaveTextContent("Booking #77 declined.");
    expect(
      screen.queryByRole("dialog", { name: "Decline this booking?" }),
    ).not.toBeInTheDocument();
  });

  it("prevents duplicate booking declines and keeps the modal open on API errors", async () => {
    state.activeBusiness = {
      id: "service-1",
      name: "Paws Clinic",
      business_type: "SERVICE_PROVIDER",
    };
    state.businesses = [state.activeBusiness];
    vi.mocked(fetchVendorBookings).mockResolvedValue([booking]);
    let rejectDecline!: (error: Error) => void;
    vi.mocked(updateVendorBookingStatus).mockReturnValue(
      new Promise((_, reject) => {
        rejectDecline = reject;
      }),
    );
    render(<VendorOrdersPage />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Decline booking" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Decline this booking?",
    });
    fireEvent.change(
      within(dialog).getByRole("textbox", { name: "Reason for declining" }),
      { target: { value: "Schedule conflict" } },
    );
    const declineButton = within(dialog).getByRole("button", {
      name: "Decline booking",
    });
    fireEvent.click(declineButton);
    expect(await within(dialog).findByRole("status")).toHaveTextContent(
      "Please wait",
    );
    expect(declineButton).toBeDisabled();
    fireEvent.click(declineButton);
    expect(updateVendorBookingStatus).toHaveBeenCalledTimes(1);
    rejectDecline(new Error("Booking update failed."));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Booking update failed.",
    );
    expect(
      screen.getByRole("dialog", { name: "Decline this booking?" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Decline booking" }),
    ).toBeEnabled();
  });
});
