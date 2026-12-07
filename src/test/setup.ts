import { afterEach } from "vitest";
import { clearPublicGetCache } from "../services/publicGetCache";
import '@testing-library/jest-dom/vitest'

class MockIntersectionObserver {
  observe() {}

  unobserve() {}

  disconnect() {}

  takeRecords() {
    return []
  }
}

globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver
afterEach(() => clearPublicGetCache());
