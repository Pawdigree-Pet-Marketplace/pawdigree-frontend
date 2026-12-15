import { beforeEach, describe, expect, it, vi } from "vitest";
import { vendorAuthenticatedFetch } from "./vendorAuthenticatedFetch";
import { createVendorSupportRequest, listVendorSupportMessages, listVendorSupportRequests, replyToVendorSupportRequest } from "./vendorSupportApi";

vi.mock("./vendorAuthenticatedFetch", () => ({ vendorAuthenticatedFetch: vi.fn() }));
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("vendorSupportApi", () => {
  beforeEach(() => vi.mocked(vendorAuthenticatedFetch).mockReset());
  it("lists requests through the authenticated vendor API", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue(response({ count: 0, next: null, previous: null, results: [] }));
    await listVendorSupportRequests();
    expect(vendorAuthenticatedFetch).toHaveBeenCalledWith(expect.stringContaining("/api/support/requests/?page_size=50"), undefined);
  });
  it("posts only the supported category, subject, and description fields", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue(response({ request_id: "id" }, 201));
    await createVendorSupportRequest({ category: "OTHER", subject: "Help", description: "Please help" });
    expect(vi.mocked(vendorAuthenticatedFetch).mock.calls[0][1]).toMatchObject({ method: "POST", body: JSON.stringify({ category: "OTHER", subject: "Help", description: "Please help" }) });
  });
  it("loads conversation history and posts a message body", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValueOnce(response({ results: [] })).mockResolvedValueOnce(response({ message_id: "m1" }, 201));
    await listVendorSupportMessages("request/id");
    await replyToVendorSupportRequest("request-id", "More detail");
    expect(vi.mocked(vendorAuthenticatedFetch).mock.calls[0][0]).toContain("request%2Fid/messages/?page_size=50");
    expect(vi.mocked(vendorAuthenticatedFetch).mock.calls[1][1]).toMatchObject({ method: "POST", body: JSON.stringify({ body: "More detail" }) });
  });
  it("follows backend pagination to include the full inbox and message history", async () => {
    vi.mocked(vendorAuthenticatedFetch)
      .mockResolvedValueOnce(response({ count: 2, next: "https://api.example/api/support/requests/?page=2", previous: null, results: [{ request_id: "r1" }] }))
      .mockResolvedValueOnce(response({ count: 2, next: null, previous: "https://api.example/api/support/requests/?page=1", results: [{ request_id: "r2" }] }));
    const result = await listVendorSupportRequests();
    expect(result.results).toHaveLength(2);
    expect(vendorAuthenticatedFetch).toHaveBeenLastCalledWith("https://api.example/api/support/requests/?page=2", undefined);
  });
  it("surfaces backend validation errors", async () => {
    vi.mocked(vendorAuthenticatedFetch).mockResolvedValue(response({ subject: ["This field is required."] }, 400));
    await expect(listVendorSupportRequests()).rejects.toThrow("subject: This field is required.");
  });
});
