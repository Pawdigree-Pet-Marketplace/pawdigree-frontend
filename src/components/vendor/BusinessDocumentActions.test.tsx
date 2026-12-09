import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackProvider } from "../feedback";
import { BusinessDocumentActions, type BusinessDocumentFile } from "./BusinessDocumentActions";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../../services/api", () => ({ default: "https://api.example.test" }));
vi.mock("../../services/vendorAuthenticatedFetch", () => ({ vendorAuthenticatedFetch: request }));

const document: BusinessDocumentFile = {
  document_id: "doc-1", document_type: "REGISTRATION", original_filename: "business-licence.pdf",
  content_type: "application/pdf", review_status: "pending", preview_url: "/api/documents/doc-1/download/?disposition=inline",
  download_url: "/api/documents/doc-1/download/", can_replace: true,
};

describe("BusinessDocumentActions", () => {
  beforeEach(() => {
    request.mockReset().mockResolvedValue({ ok: true, blob: async () => new Blob(["document"], { type: "application/pdf" }) });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:test-document"), revokeObjectURL: vi.fn() }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("fetches an authenticated PDF blob and previews it in the central modal", async () => {
    const user = userEvent.setup();
    render(<FeedbackProvider><BusinessDocumentActions document={document} /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: /preview/i }));
    expect(await screen.findByTitle("Preview of business-licence.pdf")).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith("https://api.example.test/api/documents/doc-1/download/?disposition=inline");
  });

  it("downloads the file using its actual filename", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(<FeedbackProvider><BusinessDocumentActions document={document} /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(request).toHaveBeenCalledWith("https://api.example.test/api/documents/doc-1/download/");
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
  });

  it("explains unsupported preview formats while retaining download access", async () => {
    const user = userEvent.setup();
    render(<FeedbackProvider><BusinessDocumentActions document={{ ...document, content_type: "application/msword" }} /></FeedbackProvider>);
    await user.click(screen.getByRole("button", { name: /preview/i }));
    expect(await screen.findByText(/preview is not supported for this file type/i)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "Download" })).toHaveLength(2);
  });
});
