import { clearPublicGetCache } from "./publicGetCache";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api";

vi.mock("./api", () => ({
  default: "https://api.example.test",
  apiRequest: vi.fn(),
}));

describe("public pet location service", () => {
  beforeEach(() => {
    clearPublicGetCache();
    vi.resetModules();
    vi.mocked(apiRequest).mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it("fetches the backend town list and caches it for repeated callers", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce(["Entebbe", "Kampala"]);
    const { fetchPetLocations } = await import("./petsApi");

    await expect(fetchPetLocations()).resolves.toEqual(["Entebbe", "Kampala"]);
    await expect(fetchPetLocations()).resolves.toEqual(["Entebbe", "Kampala"]);

    expect(apiRequest).toHaveBeenCalledOnce();
    expect(apiRequest).toHaveBeenCalledWith("/pets/public/locations/");
  });

  it("returns dynamic town suggestions and handles an empty response", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce(["Mbarara", "Jinja"]);
    const { fetchSuggestions } = await import("./petsApi");

    await expect(fetchSuggestions("mba", ["location"])).resolves.toEqual([
      expect.objectContaining({ kind: "location", label: "Mbarara" }),
    ]);

    vi.resetModules();
    vi.mocked(apiRequest).mockReset().mockResolvedValueOnce([]);
    const emptyService = await import("./petsApi");
    await expect(emptyService.fetchPetLocations()).resolves.toEqual([]);
  });

  it("retries after an API error instead of caching the failure", async () => {
    vi.mocked(apiRequest)
      .mockRejectedValueOnce(new Error("Locations unavailable"))
      .mockResolvedValueOnce(["Jinja"]);
    const { fetchPetLocations } = await import("./petsApi");

    await expect(fetchPetLocations()).rejects.toThrow("Locations unavailable");
    await expect(fetchPetLocations()).resolves.toEqual(["Jinja"]);
    expect(apiRequest).toHaveBeenCalledTimes(2);
  });

  it("refreshes expired cache entries and supports an explicit refresh", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    vi.mocked(apiRequest)
      .mockResolvedValueOnce(["Jinja"])
      .mockResolvedValueOnce(["Jinja", "Mbarara"])
      .mockResolvedValueOnce(["Entebbe"]);
    const { fetchPetLocations } = await import("./petsApi");

    await fetchPetLocations();
    await fetchPetLocations();
    expect(apiRequest).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    await expect(fetchPetLocations()).resolves.toEqual(["Jinja", "Mbarara"]);
    await expect(fetchPetLocations({ refresh: true })).resolves.toEqual(["Entebbe"]);
    expect(apiRequest).toHaveBeenCalledTimes(3);
  });
});
