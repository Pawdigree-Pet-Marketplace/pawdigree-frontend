import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

vi.mock(
  "../../components/navigation/CustomerTopNavbar/CustomerTopNavbar",
  () => ({ default: () => <nav /> }),
);
vi.mock(
  "../../components/navigation/CustomerSideMenu/CustomerSideMenu",
  () => ({ default: () => <aside /> }),
);
vi.mock(
  "../../components/navigation/CustomerBottomNavbar/CustomerBottomNavbar",
  () => ({ default: () => <nav /> }),
);

import CustomerVendorProfilePage from "./CustomerVendorProfilePage";

const vendor = {
  id: "7f45191c-09cf-4ae6-9a6b-dcd0a8c438a1",
  slug: "paws-clinic",
  name: "Paws Clinic",
  city_district: "Kampala",
  verification_status: "approved",
  description: "A caring clinic.",
  categories: ["Veterinary"],
};

function RoutePath() {
  return <output data-testid="route-path">{useLocation().pathname}</output>;
}

function renderProfile(path = "/vendors/paws-clinic") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/vendors/:slug" element={<CustomerVendorProfilePage />} />
      </Routes>
      <RoutePath />
    </MemoryRouter>,
  );
}

function stubApi({ business = vendor, businessStatus = 200 }: {
  business?: typeof vendor;
  businessStatus?: number;
} = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/businesses/public/")) {
      return new Response(JSON.stringify(business), {
        status: businessStatus,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe("customer vendor profile slug routes", () => {
  it("loads a directly opened slug URL through the slug endpoint", async () => {
    const fetchMock = stubApi();
    renderProfile("/vendors/paws-clinic");

    expect(await screen.findByRole("heading", { name: "Paws Clinic" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([url]) => String(url)).join("\n"))
      .toContain("/businesses/public/paws-clinic/");
  });

  it("renders the business while its pet list loads independently", async () => {
    let resolveRequest!: (response: Response) => void;
    let resolvePets!: (response: Response) => void;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input).includes("/businesses/public/")) {
        return new Promise<Response>((resolve) => { resolveRequest = resolve; });
      }
      return new Promise<Response>((resolve) => { resolvePets = resolve; });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderProfile();

    expect(screen.getByLabelText("Loading vendor")).toBeInTheDocument();
    await waitFor(() => expect(resolveRequest).toBeTypeOf("function"));
    resolveRequest(new Response(JSON.stringify(vendor), { status: 200, headers: { "Content-Type": "application/json" } }));
    expect(await screen.findByRole("heading", { name: "Paws Clinic" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading vendor pets" })).toBeInTheDocument();
    resolvePets(new Response(JSON.stringify([]), { status: 200, headers: { "Content-Type": "application/json" } }));
  });

  it("redirects an old UUID URL to the permanent readable slug", async () => {
    const fetchMock = stubApi();
    renderProfile(`/vendors/${vendor.id}`);

    expect(await screen.findByRole("heading", { name: "Paws Clinic" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("route-path")).toHaveTextContent("/vendors/paws-clinic"));
    expect(await screen.findByText("No pets listed yet")).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([url]) => String(url)).join("\n"))
      .toContain(`/businesses/public/${vendor.id}/`);
  });

  it("shares the readable slug URL", async () => {
    const user = userEvent.setup();
    stubApi();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    renderProfile();
    await screen.findByRole("heading", { name: "Paws Clinic" });

    await user.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({
      url: `${window.location.origin}/vendors/paws-clinic`,
    })));
  });

  it("shows a useful unavailable state for an unknown slug or API error", async () => {
    stubApi({ businessStatus: 404 });
    renderProfile("/vendors/no-such-vendor");

    expect(await screen.findByRole("alert")).toHaveTextContent("Vendor profile unavailable");
    expect(screen.getByRole("link", { name: "Browse vendors" })).toHaveAttribute("href", "/vendors");
  });
});
