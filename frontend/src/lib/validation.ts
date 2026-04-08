import { isValidPhoneNumber,  } from 'libphonenumber-js';

export const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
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

export function isStrongPassword(value: string): boolean {
  const v = clean(value);
  return (
    v.length >= 8 &&
    /[a-z]/.test(v) &&
    /[A-Z]/.test(v) &&
    /[0-9]/.test(v) &&
    /[^A-Za-z0-9]/.test(v)
  );
}

export function isValidUsername(v: string): boolean {
  const u = clean(v);
  return u.length >= 3 && usernameRegex.test(u);
}
