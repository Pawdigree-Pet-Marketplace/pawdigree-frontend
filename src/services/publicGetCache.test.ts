import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cachedPublicGet, clearPublicGetCache } from "./publicGetCache";

beforeEach(() => clearPublicGetCache());
afterEach(() => vi.restoreAllMocks());

describe("public GET cache", () => {
  it("deduplicates identical in-flight reads and reuses the result", async () => {
    let resolve!: (value: string) => void;
    const load = vi.fn(() => new Promise<string>((done) => { resolve = done; }));
    const first = cachedPublicGet("pets?page=1", load);
    const second = cachedPublicGet("pets?page=1", load);
    expect(load).toHaveBeenCalledTimes(1);
    resolve("pets");
    await expect(Promise.all([first, second])).resolves.toEqual(["pets", "pets"]);
    await expect(cachedPublicGet("pets?page=1", load)).resolves.toBe("pets");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("expires results after their TTL", async () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1_000);
    const load = vi.fn().mockResolvedValue("value");
    await cachedPublicGet("services?page=1", load, 500);
    now.mockReturnValue(1_501);
    await cachedPublicGet("services?page=1", load, 500);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does not cache failures", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("recovered");
    await expect(cachedPublicGet("categories:services", load)).rejects.toThrow("offline");
    await expect(cachedPublicGet("categories:services", load)).resolves.toBe("recovered");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("prevents an earlier request from repopulating after mutation invalidation", async () => {
    let resolveOld!: (value: string) => void;
    const oldLoad = () => new Promise<string>((resolve) => { resolveOld = resolve; });
    const oldRequest = cachedPublicGet("products?page=1", oldLoad);
    clearPublicGetCache();
    resolveOld("stale");
    await oldRequest;
    const freshLoad = vi.fn().mockResolvedValue("fresh");
    await expect(cachedPublicGet("products?page=1", freshLoad)).resolves.toBe("fresh");
    expect(freshLoad).toHaveBeenCalledTimes(1);
  });
});
