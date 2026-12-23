// src/lib/sanitize.ts

/** Collapse repeated spaces, trim edges, and strip control/script brackets. */
export function cleanText(value: string, maxLength = 200): string {
  return value
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/** Capitalize the first letter of each word (keeps hyphens/apostrophes). */
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s'-])([a-z])/g, (_, sep: string, char: string) => sep + char.toUpperCase());
}

/** Full name: letters, spaces, hyphens, apostrophes, periods. */
export function sanitizeFullName(value: string): string {
  return cleanText(value.replace(/[^a-zA-Z\s.'-]/g, ""), 100);
}

/** City / State: letters, spaces, hyphens, apostrophes. */
export function sanitizePlaceName(value: string): string {
  return toTitleCase(cleanText(value.replace(/[^a-zA-Z\s'-]/g, ""), 60));
}

/** Street address: allow letters, numbers, spaces, and common punctuation. */
export function sanitizeAddress(value: string): string {
  return cleanText(value.replace(/[^a-zA-Z0-9\s,./#'()-]/g, ""), 200);
}

/** Email: strip all whitespace and lowercase. */
export function sanitizeEmail(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase().slice(0, 120);
}

/** Promo code: strip spaces/symbols and uppercase. */
export function sanitizePromoCode(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase().slice(0, 32);
}

/**
 * Normalizes Nigerian phone input to 11 local digits (e.g. 09199000007).
 * Handles:
 *  - +2349199000007  -> 09199000007
 *  - 2349199000007   -> 09199000007
 *  - 23409199000007  -> 09199000007
 *  - 9199000007      -> 09199000007
 *  - 0919 900 0007   -> 09199000007
 */
export function normalizeNigerianPhone(value: string): string {
  let digits = value.replace(/\D/g, "");

  if (digits.startsWith("2340") && digits.length === 14) {
    digits = digits.slice(3); // -> 0XXXXXXXXXX
  } else if (digits.startsWith("234") && digits.length === 13) {
    digits = `0${digits.slice(3)}`; // -> 0XXXXXXXXXX
  } else if (digits.length === 10 && /^[789]/.test(digits)) {
    digits = `0${digits}`; // -> 0XXXXXXXXXX
  }

  return digits.slice(0, 11);
}

/** True only for valid 11-digit Nigerian mobile numbers (070, 080, 081, 090, 091...). */
export function isValidNigerianPhone(value: string): boolean {
  const normalized = normalizeNigerianPhone(value);
  return /^0[789][01]\d{8}$/.test(normalized);
}

/** Convert normalized 11-digit phone to E.164 (+2349199000007) for Supabase RPC. */
export function toE164NigerianPhone(value: string): string {
  const local = normalizeNigerianPhone(value);
  return local.startsWith("0") ? `+234${local.slice(1)}` : `+234${local}`;
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizeEmail(value));
}