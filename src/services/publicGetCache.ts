const DEFAULT_TTL_MS = 30_000;
type CachedValue = { expiresAt: number; value: unknown };
const values = new Map<string, CachedValue>();
const pending = new Map<string, Promise<unknown>>();
let generation = 0;

/** Short-lived cache for explicitly public GET resources only. */
export function cachedPublicGet<T>(key: string, load: () => Promise<T>, ttlMs = DEFAULT_TTL_MS): Promise<T> {
  const cached = values.get(key);
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.value as T);
  if (cached) values.delete(key);
  const inFlight = pending.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const requestGeneration = generation;
  const request = load().then((value) => {
    if (requestGeneration === generation) values.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }).finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });
  pending.set(key, request);
  return request;
}

/** Mutations invalidate cached public data so later reads reflect changes. */
export function clearPublicGetCache() {
  generation += 1;
  values.clear();
  pending.clear();
}

export function resetPublicGetCacheForTests() {
  clearPublicGetCache();
}
