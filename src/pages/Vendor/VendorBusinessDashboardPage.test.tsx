import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VendorBusinessDashboardPage from "./VendorBusinessDashboardPage";
import { VendorBusinessContext } from "../../services/vendorBusinessStore";
import { fetchVendorDashboardStats } from "../../services/vendorDashboardApi";

vi.mock("../../services/api", () => ({ apiRequest: vi.fn().mockResolvedValue({ first_name: "Faith" }) }));
vi.mock("../../services/vendorDashboardApi", () => ({
  fetchVendorDashboardStats: vi.fn(),
  formatDashboardMoney: (amount: string, currency: string) => `${currency} ${Number(amount).toFixed(2)}`,
}));
vi.mock("../../components/BusinessVerificationStatus/BusinessVerificationStatus", () => ({ default: () => null }));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ children, title }: { children: React.ReactNode; title: string }) => <main><h1>{title}</h1>{children}</main>,
}));

const stats = {
  currency: "UGX", total_sales: "120.00", orders: 2, revenue_net: "120.00", pending_bookings: 3,
  breakdown: { merchandise_sales: "20.00", pet_sales: "100.00", vendor_refunds_confirmed: "0.00", vendor_refunds_required: "0.00" },
  unallocated_payment_refunds: { amounts_by_currency: {}, count_only: 0 }, refund_limitations: {},
};

function renderBusinessDashboard(business_type: string, id = "0a1743ac-71e5-4125-a0e6-fbe42a4cb45c") {
  localStorage.setItem("token", "vendor-token");
  localStorage.setItem("role", "VENDOR");
  return render(<MemoryRouter><VendorBusinessContext.Provider value={{ business: { id, name: "Selected business", business_type } }}><VendorBusinessDashboardPage /></VendorBusinessContext.Provider></MemoryRouter>);
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(fetchVendorDashboardStats).mockResolvedValue(stats);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe("VendorBusinessDashboardPage", () => {
  it("shows merchandise sales, orders, and revenue for the selected business UUID", async () => {
    renderBusinessDashboard("PRODUCT_SELLER");
    expect(screen.getByText("Orders")).toBeInTheDocument();
    expect(await screen.findByText("UGX 20.00")).toBeInTheDocument();
    expect(screen.getByText("UGX 120.00")).toBeInTheDocument();
    expect(screen.getByText("2", { selector: "strong" })).toBeInTheDocument();
    expect(fetchVendorDashboardStats).toHaveBeenCalledWith("0a1743ac-71e5-4125-a0e6-fbe42a4cb45c");
    expect(screen.queryByRole("heading", { name: /BUSINESS WALLET/i })).not.toBeInTheDocument();
    expect(screen.queryByText("Pending Bookings")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "RECENT ORDERS" })).toBeInTheDocument();
  });

  it("shows supported pet sales without inventing adoption application statistics", async () => {
    renderBusinessDashboard("PET_SALE_ADOPTION");
    expect(await screen.findByText("Pet Sales")).toBeInTheDocument();
    expect(await screen.findByText("UGX 120.00")).toBeInTheDocument();
    expect(await screen.findByText("UGX 100.00")).toBeInTheDocument();
    expect(screen.queryByText("Adoption Applications")).not.toBeInTheDocument();
    expect(screen.queryByText("Orders")).not.toBeInTheDocument();
    expect(screen.queryByText("Pending Bookings")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "RECENT ORDERS & BOOKINGS" })).not.toBeInTheDocument();
  });

  it("shows only pending bookings for service businesses", async () => {
    renderBusinessDashboard("SERVICE_PROVIDER");
    expect(await screen.findByText("Pending Bookings")).toBeInTheDocument();
    expect(await screen.findByText("3", { selector: "strong" })).toBeInTheDocument();
    expect(screen.queryByText("Services")).not.toBeInTheDocument();
    expect(screen.queryByText("Orders")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "RECENT BOOKINGS" })).toBeInTheDocument();
  });

  it("clears old business values and ignores an older request after switching businesses", async () => {
    let resolveFirst!: (value: typeof stats) => void;
    const first = new Promise<typeof stats>((resolve) => { resolveFirst = resolve; });
    vi.mocked(fetchVendorDashboardStats)
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({ ...stats, total_sales: "0.00", breakdown: { ...stats.breakdown, merchandise_sales: "0.00" } });
    const view = renderBusinessDashboard("PRODUCT_SELLER", "0a1743ac-71e5-4125-a0e6-fbe42a4cb451");
    expect(screen.getAllByText("Loading…").length).toBeGreaterThan(0);
    view.rerender(<MemoryRouter><VendorBusinessContext.Provider value={{ business: { id: "0a1743ac-71e5-4125-a0e6-fbe42a4cb452", name: "Second business", business_type: "PRODUCT_SELLER" } }}><VendorBusinessDashboardPage /></VendorBusinessContext.Provider></MemoryRouter>);
    expect(fetchVendorDashboardStats).toHaveBeenNthCalledWith(2, "0a1743ac-71e5-4125-a0e6-fbe42a4cb452");
    expect(await screen.findByText("UGX 0.00")).toBeInTheDocument();
    resolveFirst({ ...stats, breakdown: { ...stats.breakdown, merchandise_sales: "99.00" } });
    await waitFor(() => expect(screen.queryByText("UGX 99.00")).not.toBeInTheDocument());
  });

  it("shows loading then an error without carrying over prior business statistics", async () => {
    vi.mocked(fetchVendorDashboardStats).mockRejectedValueOnce(new Error("offline"));
    renderBusinessDashboard("SERVICE_PROVIDER");
    expect(screen.getByText("Loading…")).toBeInTheDocument();
    expect(await screen.findByText("Dashboard statistics could not be loaded. Please try again later.")).toBeInTheDocument();
    expect(screen.getByText("Could not load", { selector: "strong" })).toBeInTheDocument();
  });
});
