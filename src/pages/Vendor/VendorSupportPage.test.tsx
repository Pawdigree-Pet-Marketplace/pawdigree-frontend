import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import * as supportApi from "../../services/vendorSupportApi";
import VendorSupportPage from "./VendorSupportPage";

vi.mock("../../services/vendorSupportApi", () => ({
  listVendorSupportRequests: vi.fn(), getVendorSupportRequest: vi.fn(), listVendorSupportMessages: vi.fn(),
  createVendorSupportRequest: vi.fn(), replyToVendorSupportRequest: vi.fn(),
}));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => <main><h1>{title}</h1>{children}</main>,
}));

const request = (overrides: Partial<supportApi.VendorSupportRequest> = {}): supportApi.VendorSupportRequest => ({
  request_id: "r-1", ticket_reference: "SUP-ABC123", requester_type: "VENDOR", category: "GENERAL_ENQUIRIES",
  subject: "Question about my account", description: "Could someone help?", status: "IN_PROGRESS",
  created_at: "2026-12-10T09:00:00Z", updated_at: "2026-12-10T10:00:00Z", resolved_at: null, closed_at: null, ...overrides,
});
const page = <T,>(results: T[]) => ({ results, count: results.length, next: null, previous: null });
const renderPage = () => render(<MemoryRouter><VendorSupportPage /></MemoryRouter>);

describe("VendorSupportPage", () => {
  beforeEach(() => {
    vi.mocked(supportApi.listVendorSupportRequests).mockResolvedValue(page([request()]));
    vi.mocked(supportApi.getVendorSupportRequest).mockImplementation(async () => request());
    vi.mocked(supportApi.listVendorSupportMessages).mockResolvedValue(page([{ message_id: "m-1", sender_type: "SUPPORT", body: "We’re looking into this.", created_at: "2026-12-10T10:00:00Z" }]));
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it("shows the vendor inbox and reads administrator replies with request status", async () => {
    renderPage();
    expect(await screen.findByText("SUP-ABC123")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /SUP-ABC123/ }));
    expect(await screen.findByText("We’re looking into this.")).toBeInTheDocument();
    expect(screen.getAllByText("In progress").length).toBeGreaterThan(0);
    expect(screen.getByText("Pawdigree Support")).toBeInTheDocument();
  });

  it("creates a vendor-account request and opens its conversation", async () => {
    const created = request({ request_id: "r-2", ticket_reference: "SUP-NEW123", subject: "Payment question" });
    vi.mocked(supportApi.createVendorSupportRequest).mockResolvedValue(created);
    vi.mocked(supportApi.getVendorSupportRequest).mockResolvedValue(created);
    vi.mocked(supportApi.listVendorSupportMessages).mockResolvedValue(page([]));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New request" }));
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Payment question" } });
    fireEvent.change(screen.getByPlaceholderText(/Share the details/), { target: { value: "I need help with a payment." } });
    fireEvent.click(screen.getByRole("button", { name: "Send to Pawdigree" }));
    await waitFor(() => expect(supportApi.createVendorSupportRequest).toHaveBeenCalledWith({ category: "GENERAL_ENQUIRIES", subject: "Payment question", description: "I need help with a payment." }));
    expect(await screen.findByText("Request SUP-NEW123 has been sent to the Pawdigree support team.")).toBeInTheDocument();
  });

  it("sends replies and makes closed conversations read-only", async () => {
    renderPage(); fireEvent.click(await screen.findByRole("button", { name: /SUP-ABC123/ }));
    fireEvent.change(await screen.findByLabelText("Add to the conversation"), { target: { value: "Here is more information." } });
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
    await waitFor(() => expect(supportApi.replyToVendorSupportRequest).toHaveBeenCalledWith("r-1", "Here is more information."));
    vi.mocked(supportApi.listVendorSupportRequests).mockResolvedValue(page([request({ status: "CLOSED" })]));
    vi.mocked(supportApi.getVendorSupportRequest).mockResolvedValue(request({ status: "CLOSED" }));
    cleanup();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /SUP-ABC123/ }));
    expect(await screen.findByText("This conversation is closed and can no longer receive replies.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send reply" })).not.toBeInTheDocument();
  });

  it("shows loading errors and empty inbox states", async () => {
    vi.mocked(supportApi.listVendorSupportRequests).mockRejectedValueOnce(new Error("offline"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
    cleanup();
    vi.mocked(supportApi.listVendorSupportRequests).mockResolvedValueOnce(page([]));
    renderPage();
    expect(await screen.findByText("No conversations yet")).toBeInTheDocument();
  });
});
