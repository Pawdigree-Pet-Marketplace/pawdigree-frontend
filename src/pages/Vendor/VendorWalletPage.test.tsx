import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import VendorWalletPage from "./VendorWalletPage";
import { VendorBusinessContext } from "../../services/vendorBusinessStore";

vi.mock("../../services/vendorBusinessStore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/vendorBusinessStore")>();
  return { ...actual, useVendorBusinesses: () => ({ businesses: [{ id: "business-2", name: "Second business" }] }) };
});
vi.mock("../../components/vendor/VendorWalletPanel", () => ({
  default: ({ businessId, businesses }: { businessId?: string; businesses: Array<{ id: string }> }) => (
    <div data-testid="wallet-panel" data-business-id={businessId ?? "all"} data-business-count={businesses.length} />
  ),
}));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ children, mainVendorDashboard }: { children: React.ReactNode; mainVendorDashboard?: boolean }) => (
    <main data-main-vendor={String(Boolean(mainVendorDashboard))}>{children}</main>
  ),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("VendorWalletPage", () => {
  it("loads the consolidated wallet in the main vendor workspace", () => {
    render(<MemoryRouter><VendorWalletPage /></MemoryRouter>);
    expect(screen.getByTestId("wallet-panel")).toHaveAttribute("data-business-id", "all");
    expect(screen.getByTestId("wallet-panel")).toHaveAttribute("data-business-count", "1");
    expect(screen.getByRole("main")).toHaveAttribute("data-main-vendor", "true");
  });

  it("passes the selected business to the existing wallet interface", () => {
    const business = { id: "business-42", name: "Selected business", business_type: "PRODUCT_SELLER" };
    render(<MemoryRouter><VendorBusinessContext.Provider value={{ business }}><VendorWalletPage /></VendorBusinessContext.Provider></MemoryRouter>);
    expect(screen.getByTestId("wallet-panel")).toHaveAttribute("data-business-id", "business-42");
    expect(screen.getByRole("main")).toHaveAttribute("data-main-vendor", "false");
  });
});
