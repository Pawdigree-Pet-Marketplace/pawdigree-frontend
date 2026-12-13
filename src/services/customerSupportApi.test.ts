import { beforeEach, describe, expect, it, vi } from "vitest";
import { customerAuthenticatedFetch } from "./customerAuthenticatedFetch";
import {
  createCustomerSupportRequest,
  listCustomerSupportMessages,
  listCustomerSupportRequests,
  sendCustomerSupportMessage,
} from "./customerSupportApi";

vi.mock("./customerAuthenticatedFetch", () => ({
  customerAuthenticatedFetch: vi.fn(),
}));

const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe("customerSupportApi", () => {
  beforeEach(() => vi.mocked(customerAuthenticatedFetch).mockReset());

  it("lists requests through the authenticated customer API", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(
      response({ count: 0, next: null, previous: null, results: [] }),
    );
    await listCustomerSupportRequests();
    expect(customerAuthenticatedFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/support/requests/"),
      undefined,
    );
  });

  it("posts only category, subject, and description when creating a request", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(
      response({ request_id: "id" }, 201),
    );
    await createCustomerSupportRequest({
      category: "PET_ADOPTION",
      subject: "Help",
      description: "Please help",
    });
    expect(vi.mocked(customerAuthenticatedFetch).mock.calls[0][1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({
        category: "PET_ADOPTION",
        subject: "Help",
        description: "Please help",
      }),
    });
  });

  it("loads conversation history and posts a message body", async () => {
    vi.mocked(customerAuthenticatedFetch)
      .mockResolvedValueOnce(response({ results: [] }))
      .mockResolvedValueOnce(response({ message_id: "m1" }, 201));
    await listCustomerSupportMessages("request/id");
    await sendCustomerSupportMessage("request-id", "More detail");
    expect(vi.mocked(customerAuthenticatedFetch).mock.calls[0][0]).toContain(
      "request%2Fid/messages/",
    );
    expect(vi.mocked(customerAuthenticatedFetch).mock.calls[1][1]).toMatchObject(
      {
        method: "POST",
        body: JSON.stringify({ body: "More detail" }),
      },
    );
  });

  it("follows message pagination to include the full history", async () => {
    vi.mocked(customerAuthenticatedFetch)
      .mockResolvedValueOnce(
        response({
          count: 2,
          next: "https://api.example/api/support/requests/r1/messages/?page=2",
          previous: null,
          results: [{ message_id: "m1" }],
        }),
      )
      .mockResolvedValueOnce(
        response({
          count: 2,
          next: null,
          previous: "https://api.example/api/support/requests/r1/messages/?page=1",
          results: [{ message_id: "m2" }],
        }),
      );
    const result = await listCustomerSupportMessages("r1");
    expect(result.results).toHaveLength(2);
    expect(customerAuthenticatedFetch).toHaveBeenLastCalledWith(
      "https://api.example/api/support/requests/r1/messages/?page=2",
      undefined,
    );
  });

  it("surfaces backend validation errors", async () => {
    vi.mocked(customerAuthenticatedFetch).mockResolvedValue(
      response({ subject: ["This field is required."] }, 400),
    );
    await expect(listCustomerSupportRequests()).rejects.toThrow(
      "subject: This field is required.",
    );
  });
});
