/**
 * Normalizes a phone number string for validation and PostgreSQL storage.
 * Strips spaces, dashes, and parentheses; converts 11-digit Indian leading-0
 * numbers (e.g. 09876543210) to 10-digit format (9876543210).
 */
export function normalizePhoneNumber(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (/^0[6-9][0-9]{9}$/.test(cleaned)) {
    return cleaned.slice(1);
  }
  return cleaned;
}

/**
 * Validates normalized phone numbers against international E.164 (10-15 digits)
 * or standard 10-digit Indian mobile numbers (6-9 start).
 */
export function isValidPhoneNumber(raw: string): boolean {
  const normalized = normalizePhoneNumber(raw);
  if (/^[6-9][0-9]{9}$/.test(normalized)) {
    return true;
  }
  if (/^\+[1-9][0-9]{9,14}$/.test(normalized)) {
    if (normalized.startsWith("+91")) {
      return /^\+91[6-9][0-9]{9}$/.test(normalized);
    }
    return true;
  }
  return false;
}

/**
 * Normalizes email addresses consistently across Auth and `profiles`.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}
