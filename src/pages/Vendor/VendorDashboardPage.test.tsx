import { act, cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { apiRequest } from "../../services/api";
import {
  fetchVendorDashboardStats,
  fetchVendorDashboardBookings,
  fetchVendorDashboardOrders,
  fetchVendorDashboardPetSales,
} from "../../services/vendorDashboardApi";
import VendorDashboardPage from "./VendorDashboardPage";

const vendorBusinessState = vi.hoisted(() => ({ businesses: [] as Array<{ id: string; name: string; business_type: string; verification_status: string }>, loading: false, error: "" }));

vi.mock("../../services/vendorBusinessStore", () => ({
  useVendorBusiness: () => null,
  useVendorBusinesses: () => vendorBusinessState,
}));
vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, apiRequest: vi.fn() };
});
vi.mock("../../services/vendorDashboardApi", () => ({
  fetchVendorDashboardStats: vi.fn(),
  fetchVendorDashboardBookings: vi.fn(),
  fetchVendorDashboardOrders: vi.fn(),
  fetchVendorDashboardPetSales: vi.fn(),
  formatDashboardMoney: (amount: string, currency: string) => `${currency} ${Number(amount).toFixed(2)}`,
}));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));

class ControlledIntersectionObserver {
  static instances: ControlledIntersectionObserver[] = [];
  readonly observed: Element[] = [];
  private callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) { this.callback = callback; ControlledIntersectionObserver.instances.push(this); }
  observe = (element: Element) => { this.observed.push(element); };
  disconnect = vi.fn();
  unobserve = vi.fn();
  takeRecords = () => [];
  trigger(element: Element) { this.callback([{ target: element, isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
}
const page = (results: unknown[] = [], count = results.length) => ({ results, count, next: null });
const render = () => rtlRender(<MemoryRouter><VendorDashboardPage /></MemoryRouter>);

describe("VendorDashboardPage", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", undefined);
    vendorBusinessState.businesses = [];
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("token", "vendor-token");
    localStorage.setItem("role", "VENDOR");
    vi.mocked(apiRequest).mockResolvedValue({ first_name: "Faith", id: 2 });
    vi.mocked(fetchVendorDashboardStats).mockResolvedValue({
      currency: "UGX", total_sales: "123.45", orders: 2, revenue_net: "120.00", pending_bookings: 4,
      breakdown: { merchandise_sales: "23.45", pet_sales: "100.00", vendor_refunds_confirmed: "0.00", vendor_refunds_required: "0.00" },
      unallocated_payment_refunds: { amounts_by_currency: {}, count_only: 0 }, refund_limitations: {},
    });
    vi.mocked(fetchVendorDashboardOrders).mockResolvedValue(page([
      { id: 1, order_id: 101, customer: { name: "Amina" }, business_name: "Paws Shop", created_at: "2026-11-28T10:00:00Z", status: "PAID" },
    ], 3) as never);
    vi.mocked(fetchVendorDashboardPetSales).mockResolvedValue(page([
      { id: 2, order_id: 102, customer: { name: "Noah" }, business_name: "Puppy House", created_at: "2026-11-28T11:00:00Z", status: "PROCESSING", sale_state: "PAID" },
    ], 2) as never);
    vi.mocked(fetchVendorDashboardBookings).mockImplementation(async (status) => page(
      status === "pending" ? [] : [{ booking_id: 7, customer: { name: "Joan" }, business_name: "Happy Tails", service_name: "Grooming", start_at: "2026-11-29T09:30:00Z", created_at: "2026-11-28T10:00:00Z", status: "pending" }],
      status === "pending" ? 4 : 1,
    ) as never);
  });

  it("shows draft status, business type, preview and continue editing actions", async () => {
    const businessName = "Vanessa's Pet Care and Wellness Centre";
    vendorBusinessState.businesses = [{ id: "draft-7", name: businessName, business_type: "SERVICE_PROVIDER", verification_status: "draft" }];
    render();
    expect(await screen.findByText(businessName)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Open dashboard for ${businessName}` })).toBeInTheDocument();
    expect(screen.getByText("Service Provider")).toBeInTheDocument();
    expect(screen.getByText("draft")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Preview draft" })).toHaveAttribute("href", "/vendor/business/draft-7/draft-preview");
    expect(screen.getByRole("link", { name: "Continue editing" })).toHaveAttribute("href", "/vendor/business-registration/draft-7");
  });

  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("greets the vendor and loads vendor-wide order, pet sale and booking activity", async () => {
    render();
    expect(await screen.findByRole("heading", { name: "Welcome back, Faith" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /VENDOR WALLET/i })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("2", { selector: "strong" })).toBeInTheDocument());
    expect(screen.getByText("UGX 123.45")).toBeInTheDocument();
    expect(screen.getByText("UGX 120.00")).toBeInTheDocument();
    expect(screen.getByText("4", { selector: "strong" })).toBeInTheDocument();
    expect(fetchVendorDashboardStats).toHaveBeenCalledWith();
    expect(screen.getByText("Amina")).toBeInTheDocument();
    expect(screen.getByText("Noah")).toBeInTheDocument();
    expect(screen.getByText("Paws Shop")).toBeInTheDocument();
    expect(screen.getByText("Puppy House")).toBeInTheDocument();
    expect(screen.getByText("Joan")).toBeInTheDocument();
    expect(screen.getByText("Happy Tails")).toBeInTheDocument();
    expect(fetchVendorDashboardBookings).toHaveBeenCalledWith();
    expect(fetchVendorDashboardPetSales).toHaveBeenCalledWith();
  });

  it("defers orders and bookings independently until their panels approach view", async () => {
    ControlledIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", ControlledIntersectionObserver);
    const view = render();
    await waitFor(() => expect(fetchVendorDashboardStats).toHaveBeenCalled());
    expect(fetchVendorDashboardOrders).not.toHaveBeenCalled();
    expect(fetchVendorDashboardPetSales).not.toHaveBeenCalled();
    expect(fetchVendorDashboardBookings).not.toHaveBeenCalled();
    const orders = view.container.querySelector("[aria-labelledby='recent-orders-title']")!;
    const bookings = view.container.querySelector("[aria-labelledby='recent-bookings-title']")!;
    const ordersObserver = ControlledIntersectionObserver.instances.find((observer) => observer.observed.includes(orders));
    const bookingsObserver = ControlledIntersectionObserver.instances.find((observer) => observer.observed.includes(bookings));
    act(() => ordersObserver?.trigger(orders));
    await waitFor(() => expect(fetchVendorDashboardOrders).toHaveBeenCalled());
    expect(fetchVendorDashboardBookings).not.toHaveBeenCalled();
    act(() => bookingsObserver?.trigger(bookings));
    await waitFor(() => expect(fetchVendorDashboardBookings).toHaveBeenCalled());
  });
  it("shows valid zero statistics as numeric and currency-formatted zeros", async () => {
    vi.mocked(fetchVendorDashboardStats).mockResolvedValue({
      currency: "UGX", total_sales: "0.00", orders: 0, revenue_net: "0.00", pending_bookings: 0,
      breakdown: { merchandise_sales: "0.00", pet_sales: "0.00", vendor_refunds_confirmed: "0.00", vendor_refunds_required: "0.00" },
      unallocated_payment_refunds: { amounts_by_currency: {}, count_only: 0 }, refund_limitations: {},
    });
    render();
    await waitFor(() => expect(screen.getAllByText("0", { selector: "strong" })).toHaveLength(2));
    expect(screen.getAllByText("UGX 0.00")).toHaveLength(2);
  });

  it("shows activity errors and empty states honestly", async () => {
    vi.mocked(fetchVendorDashboardOrders).mockRejectedValue(new Error("offline"));
    vi.mocked(fetchVendorDashboardPetSales).mockRejectedValue(new Error("offline"));
    vi.mocked(fetchVendorDashboardBookings).mockRejectedValue(new Error("offline"));
    vi.mocked(fetchVendorDashboardStats).mockRejectedValue(new Error("offline"));
    render();
    expect(await screen.findByText("Orders could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.getByText("Bookings could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(await screen.findByText("Dashboard statistics could not be loaded. Please try again later.")).toBeInTheDocument();
  });

  it("does not render without a vendor session", () => {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    const { container } = render();
    expect(container).toBeEmptyDOMElement();
  });
});
