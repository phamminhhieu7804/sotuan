/**
 * Normalizes a Vietnamese phone number (adds leading 0 if missing).
 */
export function normalizeZaloPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 9 && /^[35789]/.test(digits)) {
    return `0${digits}`;
  }
  if (digits.startsWith('84') && digits.length >= 11) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

/**
 * Builds a direct Zalo chat URL from a phone number.
 */
export function buildZaloUrl(phone: string): string {
  const normalized = normalizeZaloPhone(phone);
  return normalized ? `https://chat.zalo.me/${normalized}` : '';
}
