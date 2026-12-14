import { describe, expect, it } from "vitest";
import {
  normalizeUgandaPhone,
  isValidUgandaPhone,
  detectProvider,
  validatePhoneForProvider,
} from "./paymentPhone";

describe("normalizeUgandaPhone", () => {
  it("normalizes national format with trunk prefix", () => {
    expect(normalizeUgandaPhone("0772123456")).toBe("0772123456");
  });

  it("normalizes national format with spaces", () => {
    expect(normalizeUgandaPhone("0772 123 456")).toBe("0772123456");
  });

  it("normalizes international format with +256", () => {
    expect(normalizeUgandaPhone("+256 772 123 456")).toBe("0772123456");
  });

  it("normalizes international format without spaces", () => {
    expect(normalizeUgandaPhone("+256772123456")).toBe("0772123456");
  });

  it("normalizes 9-digit national number without trunk prefix", () => {
    expect(normalizeUgandaPhone("772123456")).toBe("0772123456");
  });

  it("returns null for invalid numbers", () => {
    expect(normalizeUgandaPhone("12345")).toBeNull();
    expect(normalizeUgandaPhone("0872123456")).toBeNull();
    expect(normalizeUgandaPhone("")).toBeNull();
    expect(normalizeUgandaPhone("077212345")).toBeNull();
  });
});

describe("isValidUgandaPhone", () => {
  it("returns true for valid Ugandan mobile numbers", () => {
    expect(isValidUgandaPhone("0772123456")).toBe(true);
    expect(isValidUgandaPhone("+256 772 123 456")).toBe(true);
    expect(isValidUgandaPhone("0700123456")).toBe(true);
    expect(isValidUgandaPhone("0750123456")).toBe(true);
    expect(isValidUgandaPhone("0740123456")).toBe(true);
  });

  it("returns false for invalid numbers", () => {
    expect(isValidUgandaPhone("12345")).toBe(false);
    expect(isValidUgandaPhone("0872123456")).toBe(false);
    expect(isValidUgandaPhone("")).toBe(false);
  });
});

describe("detectProvider", () => {
  it("detects all Airtel Money prefixes", () => {
    expect(detectProvider("0700123456")).toBe("airtel_money");
    expect(detectProvider("0740123456")).toBe("airtel_money");
    expect(detectProvider("0750123456")).toBe("airtel_money");
    expect(detectProvider("+256 700 123 456")).toBe("airtel_money");
    expect(detectProvider("+256 740 123 456")).toBe("airtel_money");
    expect(detectProvider("+256 750 123 456")).toBe("airtel_money");
  });

  it("detects all MTN Mobile Money prefixes", () => {
    expect(detectProvider("0760123456")).toBe("mtn_momo");
    expect(detectProvider("0770123456")).toBe("mtn_momo");
    expect(detectProvider("0780123456")).toBe("mtn_momo");
    expect(detectProvider("+256 760 123 456")).toBe("mtn_momo");
    expect(detectProvider("+256 770 123 456")).toBe("mtn_momo");
    expect(detectProvider("+256 780 123 456")).toBe("mtn_momo");
  });

  it("classifies 074 as Airtel, never MTN", () => {
    expect(detectProvider("0740123456")).toBe("airtel_money");
    expect(detectProvider("0740123456")).not.toBe("mtn_momo");
  });

  it("does not assign 079 to any provider (unknown)", () => {
    expect(detectProvider("0790123456")).toBeNull();
  });

  it("returns null for unknown prefixes", () => {
    expect(detectProvider("0710123456")).toBeNull();
    expect(detectProvider("0730123456")).toBeNull();
    expect(detectProvider("0791234567")).toBeNull();
    expect(detectProvider("12345")).toBeNull();
  });
});

describe("validatePhoneForProvider", () => {
  it("accepts valid Airtel number with Airtel selected", () => {
    const result = validatePhoneForProvider("0700123456", "airtel_money");
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe("0700123456");
    expect(result.error).toBeUndefined();
  });

  it("accepts valid MTN number with MTN selected", () => {
    const result = validatePhoneForProvider("0770123456", "mtn_momo");
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe("0770123456");
    expect(result.error).toBeUndefined();
  });

  it("rejects MTN number under Airtel", () => {
    const result = validatePhoneForProvider("0760123456", "airtel_money");
    expect(result.valid).toBe(false);
    expect(result.normalized).toBe("0760123456");
    expect(result.error).toContain("Airtel Money");
  });

  it("rejects Airtel number under MTN", () => {
    const result = validatePhoneForProvider("0740123456", "mtn_momo");
    expect(result.valid).toBe(false);
    expect(result.normalized).toBe("0740123456");
    expect(result.error).toContain("MTN Mobile Money");
  });

  it("rejects invalid phone format", () => {
    const result = validatePhoneForProvider("12345", "airtel_money");
    expect(result.valid).toBe(false);
    expect(result.normalized).toBeNull();
    expect(result.error).toContain("Ugandan mobile number");
  });

  it("accepts +256 international format with correct provider", () => {
    const result = validatePhoneForProvider("+256 770 123 456", "mtn_momo");
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe("0770123456");
  });
});
