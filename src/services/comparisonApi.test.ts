import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";
import { compareListings } from "./comparisonApi";

vi.mock("./api", () => ({ apiRequest: vi.fn() }));

afterEach(() => vi.clearAllMocks());

describe("comparison API", () => {
  it("posts listing IDs to the public comparison endpoint", async () => {
    const response = { listing_type: "product", results: [] };
    vi.mocked(apiRequest).mockResolvedValue(response);

    await expect(compareListings("product", [12, 15])).resolves.toEqual(
      response,
    );

    expect(apiRequest).toHaveBeenCalledWith("/comparisons/", {
      method: "POST",
      body: JSON.stringify({
        listing_type: "product",
        listing_ids: [12, 15],
      }),
    });
  });

  it("propagates backend validation errors", async () => {
    const error = new Error("listing_ids: These listings are unavailable.");
    vi.mocked(apiRequest).mockRejectedValue(error);

    await expect(compareListings("service", [1, 2])).rejects.toBe(error);
  });
});
