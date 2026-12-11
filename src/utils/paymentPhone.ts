const UGANDA_COUNTRY_CODE = "+256";
const UGANDA_TRUNK_PREFIX = "0";

// National significant number: 9 digits starting with 7
// Normalized full number: 10 digits starting with 07
const UGANDA_MOBILE_REGEX = /^07\d{8}$/;

// Provider prefixes (3 digits after trunk prefix 0).
// These are sandbox-level allocations. Mobile number portability means
// prefixes cannot conclusively establish the current carrier.
const PROVIDER_PREFIXES: Record<string, string[]> = {
  airtel_money: ["070", "074", "075"],
  mtn_momo: ["076", "077", "078"],
};
// Sandbox-level prefix allocations. Mobile number portability means prefixes
// cannot conclusively establish the current carrier. The 079 range is not
// assigned to either provider here because its sub-blocks are not reliably
// attributable without carrier-specific data.

/**
 * Normalize a Ugandan mobile number to the 07XXXXXXXX format.
 *
 * Accepts:
 *   - 07XXXXXXXX (national with trunk prefix)
 *   - 7XXXXXXXX (national without trunk prefix)
 *   - +256 7XXXXXXXX (international)
 *   - +2567XXXXXXXX (international, no spaces)
 *   - variants with spaces or dashes
 *
 * Returns the normalized 10-digit string starting with "07", or null if
 * the input cannot be parsed as a Ugandan mobile number.
 */
export function normalizeUgandaPhone(phone: string): string | null {
  const cleaned = phone.replace(/[\s-]+/g, "");

  let national: string | null = null;

  if (cleaned.startsWith(UGANDA_COUNTRY_CODE)) {
    national = `0${cleaned.slice(UGANDA_COUNTRY_CODE.length)}`;
  } else if (cleaned.startsWith(UGANDA_TRUNK_PREFIX)) {
    national = cleaned;
  } else if (/^\d{9}$/.test(cleaned)) {
    national = `0${cleaned}`;
  }

  if (!national || !UGANDA_MOBILE_REGEX.test(national)) {
    return null;
  }

  return national;
}

/**
 * Return true when the number is a valid Ugandan mobile number.
 */
export function isValidUgandaPhone(phone: string): boolean {
  return normalizeUgandaPhone(phone) !== null;
}

/**
 * Detect the mobile money provider from a normalized Ugandan phone number.
 * Returns null when the prefix does not match any known provider.
 */
export function detectProvider(phone: string): "airtel_money" | "mtn_momo" | null {
  const normalized = normalizeUgandaPhone(phone);
  if (!normalized) return null;

  for (const [provider, prefixes] of Object.entries(PROVIDER_PREFIXES)) {
    if (prefixes.some((prefix) => normalized.startsWith(prefix))) {
      return provider as "airtel_money" | "mtn_momo";
    }
  }

  return null;
}

/**
 * Validate a phone number against the selected mobile money provider.
 *
 * Returns an object with:
 *   - valid: whether the number matches the provider
 *   - normalized: the normalized number (null if invalid format)
 *   - error: a user-facing message when validation fails
 */
export function validatePhoneForProvider(
  phone: string,
  provider: "airtel_money" | "mtn_momo",
): {
  valid: boolean;
  normalized: string | null;
  error?: string;
} {
  const normalized = normalizeUgandaPhone(phone);
  if (!normalized) {
    return {
      valid: false,
      normalized: null,
      error: "Enter a valid Ugandan mobile number, e.g. 0771 234 567 or +256 771 234 567.",
    };
  }

  const detected = detectProvider(normalized);
  if (detected !== provider) {
    const expectedLabel =
      provider === "airtel_money" ? "Airtel Money" : "MTN Mobile Money";
    return {
      valid: false,
      normalized,
      error: `This number does not belong to ${expectedLabel}. Enter a ${expectedLabel} mobile number.`,
    };
  }

  return { valid: true, normalized };
}
