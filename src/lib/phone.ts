/** Countries whose numbers have exactly ten digits after the code. Others need their own rule before they are added. */
export const COUNTRY_CODES = [
  { code: "+977", country: "Nepal" },
  { code: "+91", country: "India" },
  { code: "+1", country: "US, Canada" },
  { code: "+44", country: "UK" },
] as const;
export const DEFAULT_CODE = "+977";
export const PHONE_DIGITS = 10;

const compact = (value: string) => value.replace(/[\s().-]/g, "");

/**
 * "981-234 5678" → "+9779812345678". A number without a code is taken as Nepalese. Returns null if it isn't valid.
 * One stored form means that two people typing the same number differently still save the same thing.
 */
export function normalizePhone(value: string): string | null {
  const text = compact(value);
  if (/^[1-9]\d{9}$/.test(text)) return DEFAULT_CODE + text;
  // Spreadsheets drop the plus sign, so a full Nepalese number without one is accepted too.
  if (/^977[1-9]\d{9}$/.test(text)) return `+${text}`;
  return splitPhone(text) ? text : null;
}

/** "+9779812345678" → its two parts, or null for anything not stored in that form. */
export function splitPhone(value: string): { code: string; digits: string } | null {
  for (const { code } of COUNTRY_CODES) {
    const digits = value.slice(code.length);
    if (value.startsWith(code) && /^[1-9]\d{9}$/.test(digits)) return { code, digits };
  }
  return null;
}

/** What is wrong with the digits after the country code, in words. */
export function phoneProblem(digits: string): string | undefined {
  if (digits.startsWith("0")) return "Leave out the 0 at the start.";
  if (!/^\d*$/.test(digits)) return "Use digits only.";
  if (digits.length !== PHONE_DIGITS) return `Enter ${PHONE_DIGITS} digits. This has ${digits.length}.`;
}

/** Numbers saved before this rule existed are shown as they are. */
export function formatPhone(value: string): string {
  const parts = splitPhone(value);
  return parts ? `${parts.code} ${parts.digits}` : value;
}
