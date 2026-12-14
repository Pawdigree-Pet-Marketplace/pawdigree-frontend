import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackProvider } from "../../components/feedback";
import DocumentUpload from "./DocumentUpload";

vi.mock("../../services/api", () => ({ default: "https://api.example.test" }));
vi.mock("../../layouts/VendorLayout/VendorLayout", () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

const currentDocuments = [
  { document_id: "doc-registration", document_type: "REGISTRATION", original_filename: "trade-licence-old.pdf", content_type: "application/pdf", review_status: "pending", version: 1, can_replace: true, download_url: "/api/documents/doc-registration/download/", preview_url: "/api/documents/doc-registration/download/?disposition=inline" },
  { document_id: "doc-tax", document_type: "TAX", original_filename: "tax.pdf", content_type: "application/pdf", review_status: "approved", version: 1, can_replace: false, download_url: "/api/documents/doc-tax/download/", preview_url: "/api/documents/doc-tax/download/?disposition=inline" },
];

describe("DocumentUpload", () => {
  let replaced = false;
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    replaced = false;
    localStorage.clear();
    localStorage.setItem("access", "vendor-access");
    sessionStorage.clear();
    fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/businesses/business-123/")) return Promise.resolve({ ok: true, json: async () => ({ id: "business-123", name: "Happy Paws", business_type: "SERVICE_PROVIDER", verification_status: "draft", city_district: "Kampala" }) });
      if (url.includes("/api/documents/business/business-123/")) {
        const list = replaced ? [{ ...currentDocuments[0], document_id: "doc-registration-new", original_filename: "trade-licence-new.pdf", version: 2, can_replace: true }, currentDocuments[1]] : currentDocuments;
        return Promise.resolve({ ok: true, json: async () => list });
      }
      if (url.includes("/api/documents/doc-registration/resubmit/")) {
        replaced = true;
        return Promise.resolve({ ok: true, status: 201, json: async () => ({ ...currentDocuments[0], original_filename: "trade-licence-new.pdf", version: 2 }) });
      }
      return Promise.resolve({ ok: true, status: 200, blob: async () => new Blob(["file"], { type: "application/pdf" }) });
    });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  function renderPage() {
    return render(<FeedbackProvider><MemoryRouter initialEntries={["/vendor/documents/business-123"]}><Routes><Route path="/vendor/documents/:businessId" element={<DocumentUpload />} /></Routes></MemoryRouter></FeedbackProvider>);
  }

  it("shows uploaded filenames, upload status, and missing required-document states", async () => {
    renderPage();
    expect(await screen.findByText("trade-licence-old.pdf")).toBeInTheDocument();
    expect(screen.getByText(/Business Trading Licence · Uploaded/)).toBeInTheDocument();
    expect(screen.getByText(/Required · Not uploaded/)).toBeInTheDocument();
    expect(screen.getByText(/This document has been approved\./)).toBeInTheDocument();
  });

  it("replaces an allowed draft document, refreshes its filename, and leaves the business a draft", async () => {
    const user = userEvent.setup();
    renderPage();
    // The upload input is rendered before the business documents finish loading.
    // Wait for the replaceable document so this test exercises the replacement
    // flow instead of racing the initial onboarding request.
    expect(await screen.findByText("trade-licence-old.pdf")).toBeInTheDocument();
    const input = await screen.findByLabelText("Choose Business Trading Licence");
    const file = new File(["replacement"], "trade-licence-new.pdf", { type: "application/pdf" });
    await user.upload(input, file);
    await user.click(await screen.findByRole("button", { name: "Save replacement file" }));
    expect(await screen.findByText("trade-licence-new.pdf")).toBeInTheDocument();
    expect(await screen.findByText(/replaced successfully/i)).toBeInTheDocument();
    const replacementCall = fetchMock.mock.calls.find(([url, init]) => String(url).includes("/resubmit/") && init?.method === "POST");
    expect(replacementCall).toBeDefined();
    expect(replacementCall?.[1]?.body).toBeInstanceOf(FormData);
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/submit/"))).toBe(false);
    expect(screen.getByRole("button", { name: "Submit for Verification" })).toBeInTheDocument();
  });
});
