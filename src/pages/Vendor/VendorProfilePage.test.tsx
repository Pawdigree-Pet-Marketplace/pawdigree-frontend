import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VendorProfilePage from "./VendorProfilePage";
import { FeedbackProvider } from "../../components/feedback";
import { vendorAuthenticatedFetch } from "../../services/vendorAuthenticatedFetch";

vi.mock("../../services/api", () => ({ default: "http://api.test" }));
vi.mock("../../services/vendorAuthenticatedFetch", () => ({ vendorAuthenticatedFetch: vi.fn() }));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ children, title }: { children: ReactNode; title: string }) => (
    <main><h1>{title}</h1>{children}</main>
  ),
}));

const profileResponse = () => new Response(JSON.stringify({
  username: "vendor",
  first_name: "Faith",
  last_name: "Ahaisibwe",
  email: "faith@example.com",
  phone: "0700000000",
}), { status: 200 });

const businessesResponse = () => new Response(JSON.stringify([
  { id: "business-42", name: "Paws and Claws", verification_status: "APPROVED" },
]), { status: 200 });

function renderProfile() {
  return render(
    <MemoryRouter>
      <FeedbackProvider>
        <VendorProfilePage />
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("VendorProfilePage business activation controls", () => {
  it("shows Activate and Deactivate buttons for each business", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(profileResponse())
      .mockResolvedValueOnce(businessesResponse());

    renderProfile();

    expect(await screen.findByText("Paws and Claws")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Activate" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deactivate" })).toBeInTheDocument();
  });

  it("sends an activation request after confirmation", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(profileResponse())
      .mockResolvedValueOnce(businessesResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify({ is_active: true }), { status: 200 }));

    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Activate" }));

    const dialog = screen.getByRole("alertdialog", { name: "Activate business?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Activate" }));

    expect(await screen.findByRole("status", { name: "Business activated" })).toBeInTheDocument();
    expect(vendorAuthenticatedFetch).toHaveBeenLastCalledWith(
      "http://api.test/api/businesses/business-42/status/",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: true }),
      },
    );
  });

  it("sends a deactivation request after confirmation", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(profileResponse())
      .mockResolvedValueOnce(businessesResponse())
      .mockResolvedValueOnce(new Response(JSON.stringify({ is_active: false }), { status: 200 }));

    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));

    const dialog = screen.getByRole("alertdialog", { name: "Deactivate business?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByRole("status", { name: "Business deactivated" })).toBeInTheDocument();
    expect(vendorAuthenticatedFetch).toHaveBeenLastCalledWith(
      "http://api.test/api/businesses/business-42/status/",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false }),
      },
    );
  });

  it("does not send a request when confirmation is cancelled", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(profileResponse())
      .mockResolvedValueOnce(businessesResponse());

    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));

    const dialog = screen.getByRole("alertdialog", { name: "Deactivate business?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(vendorAuthenticatedFetch).toHaveBeenCalledTimes(2);
  });

  it("keeps API errors inside the confirmation dialog", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(profileResponse())
      .mockResolvedValueOnce(businessesResponse())
      .mockResolvedValueOnce(new Response(
        JSON.stringify({ detail: "Only approved businesses can be activated." }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ));

    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Activate" }));

    const dialog = screen.getByRole("alertdialog", { name: "Activate business?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Activate" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Only approved businesses can be activated.",
    );
    expect(screen.getByRole("alertdialog", { name: "Activate business?" })).toBeInTheDocument();
  });
});
