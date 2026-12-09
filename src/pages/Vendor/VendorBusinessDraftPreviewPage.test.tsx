import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { FeedbackProvider } from "../../components/feedback";
import VendorBusinessDraftPreviewPage from "./VendorBusinessDraftPreviewPage";

const { business, documentsRequest } = vi.hoisted(() => ({
  business: { id: "draft-1", name: "Happy Paws", description: "Pet care", business_type: "SERVICE_PROVIDER", verification_status: "draft", contact: "+256700000000", email: "hello@example.com", address: "Main Street", city_district: "Kampala" },
  documentsRequest: vi.fn(),
}));

vi.mock("../../services/vendorBusinessStore", () => ({ useVendorBusiness: () => business }));
vi.mock("../../services/api", () => ({ default: "https://api.example.test" }));
vi.mock("../../services/vendorAuthenticatedFetch", () => ({ vendorAuthenticatedFetch: documentsRequest }));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

describe("VendorBusinessDraftPreviewPage", () => {
  it("shows saved business information, document metadata and continue editing links", async () => {
    documentsRequest.mockResolvedValue({ ok: true, json: async () => [{ document_id: "doc-1", document_type: "REGISTRATION", original_filename: "business-licence.pdf", content_type: "application/pdf", preview_url: "/api/documents/doc-1/download/?disposition=inline", download_url: "/api/documents/doc-1/download/", review_status: "pending", version: 2 }] });
    render(<FeedbackProvider><MemoryRouter><VendorBusinessDraftPreviewPage /></MemoryRouter></FeedbackProvider>);
    expect(screen.getByText("Draft · Not submitted")).toBeInTheDocument();
    expect(screen.getByText("Happy Paws")).toBeInTheDocument();
    expect(screen.getByText("hello@example.com")).toBeInTheDocument();
    expect(await screen.findByText("business-licence.pdf")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /preview/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download/i })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Continue editing" })).toHaveLength(2);
  });
});
