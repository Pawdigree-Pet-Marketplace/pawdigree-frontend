import { clearPublicGetCache } from "./publicGetCache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";
import { fetchPublicBusinessById, fetchPublicBusinessBySlug } from "./publicBusinessesApi";

vi.mock("./api", () => ({
  apiRequest: vi.fn(),
}));

describe("public business lookup", () => {
  beforeEach(() => { clearPublicGetCache(); vi.mocked(apiRequest).mockReset(); });

  it("fetches the public profile by slug and retains its business UUID", async () => {
    const response = { id: "business-uuid", slug: "velvet-paw-society", name: "Velvet Paw Society" };
    vi.mocked(apiRequest).mockResolvedValueOnce(response);

    await expect(fetchPublicBusinessBySlug("velvet-paw-society")).resolves.toBe(response);
    expect(apiRequest).toHaveBeenCalledWith("/businesses/public/velvet-paw-society/");
    expect(response.id).toBe("business-uuid");
  });

  it("continues to resolve a public business by UUID when an internal link needs its slug", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ id: "business-uuid", slug: "velvet-paw-society", name: "Velvet Paw Society" });

    await expect(fetchPublicBusinessById("business-uuid")).resolves.toMatchObject({
      id: "business-uuid",
      slug: "velvet-paw-society",
    });
    expect(apiRequest).toHaveBeenCalledWith("/businesses/public/business-uuid/");
  });
});
