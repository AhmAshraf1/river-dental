/** Phone helpers backed by libphonenumber-js. Kept apart from ./validation so the
 *  ~120 kB metadata only loads on pages that actually collect a phone number. */
import { isValidPhoneNumber, parsePhoneNumberFromString, getCountryCallingCode, type CountryCode } from 'libphonenumber-js';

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
