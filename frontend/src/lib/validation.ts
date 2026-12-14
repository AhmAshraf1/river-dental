import { isValidPhoneNumber, parsePhoneNumberFromString, getCountryCallingCode, type CountryCode } from 'libphonenumber-js';

export const nameRegex = /^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u;
export const locationRegex   = /^[A-Za-z]+(?:[ '.,-][A-Za-z]+)*$/;
const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
// const phoneRegex = /^\+?[1-9]\d{0,2}[-\s]?\d{1,14}$/;
const usernameRegex          = /^[a-zA-Z0-9_]+$/;

export function clean(value: string): string {
  return value.trim();
}

export function isRequired(value: string): boolean {
  return clean(value).length > 0;
}

export function isValidName(value: string): boolean {
  return nameRegex.test(clean(value));
}

export function isValidLocation(v: string): boolean {
  return locationRegex.test(clean(v));
}

export function isValidEmail(value: string): boolean {
  if(!value) return false;
  return emailRegex.test(clean(value).toLowerCase());
}

export function isValidPhone(value: string): boolean {
  if(!value) return false;
  try{
    return isValidPhoneNumber(value) || isValidPhoneNumber(value, 'EG');
  }
  catch(error){ return false }
}

/** Normalise a phone number to E.164 for the API (falls back to the raw value). */
export function normalizePhone(value: string): string {
  const v = value.trim();
  try {
    const p = parsePhoneNumberFromString(v) ?? parsePhoneNumberFromString(v, 'EG');
    return p?.number ?? v;
  } catch { return v; }
}

/** "+20" for an ISO country code ("EG"); "" when unknown. */
export function dialCodeFor(iso: string): string {
  if (!iso) return "";
  try { return `+${getCountryCallingCode(iso.toUpperCase() as CountryCode)}`; } catch { return ""; }
}

/**
 * Called when the country changes: removes the previous country's auto dial code
 * from the phone and puts the new one in front. A number the user typed with a
 * different "+" code is left untouched.
 */
export function swapDialCode(phone: string, oldIso: string, newIso: string): string {
  const oldCode = dialCodeFor(oldIso);
  const newCode = dialCodeFor(newIso);
  let rest = phone.trim();
  if (oldCode && rest.startsWith(oldCode)) rest = rest.slice(oldCode.length).trimStart();
  if (rest.startsWith("+")) return rest;
  return newCode ? `${newCode} ${rest}`.trimEnd() + (rest ? "" : " ") : rest;
}

export const LIMITS = { name: 60, email: 254, org: 120, short: 200, long: 2000, message: 5000 } as const;

/** Returns a list of unmet password rules (empty = strong). Passwords are NOT trimmed. */
export function passwordIssues(v: string): string[] {
  const out: string[] = [];
  if (v.length < 8) out.push("At least 8 characters");
  if (v.length > 72) out.push("At most 72 characters");
  if (!/[a-z]/.test(v)) out.push("A lowercase letter");
  if (!/[A-Z]/.test(v)) out.push("An uppercase letter");
  if (!/[0-9]/.test(v)) out.push("A number");
  if (!/[^A-Za-z0-9]/.test(v)) out.push("A symbol");
  if (v !== v.trim()) out.push("No leading or trailing spaces");
  return out;
}

export function isStrongPassword(value: string): boolean {
  return passwordIssues(value).length === 0;
}

export function isValidUsername(v: string): boolean {
  const u = clean(v);
  return u.length >= 3 && usernameRegex.test(u);
}
