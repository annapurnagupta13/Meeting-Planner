// Shared by the browser forms and the server, so both enforce the same rules.
export const MIN_AGENDA_WORDS = 10;

export function wordsIn(s: string): number {
  return (String(s || "").trim().match(/\S+/g) || []).length;
}

/** Keep digits only, max 10 (for typing into the box). */
export function phoneDigits(input: string): string {
  return String(input || "").replace(/\D/g, "").slice(0, 10);
}

/**
 * Turn what someone typed into a 10-digit Indian mobile number.
 * Accepts "9876543210", "98765 43210", "+91 98765 43210", "09876543210".
 * Returns "+91 98765 43210", or null if it isn't a valid 10-digit number.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  let d = String(input || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (!/^[6-9]\d{9}$/.test(d)) return null;
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
}

export const PHONE_ERROR = "Enter a 10-digit mobile number (e.g. 98765 43210).";
