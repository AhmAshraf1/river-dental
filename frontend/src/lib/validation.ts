export const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\+?[0-9 ()-]{8,20}$/;

export function clean(value: string): string {
  return value.trim();
}

export function isRequired(value: string): boolean {
  return clean(value).length > 0;
}

export function isValidName(value: string): boolean {
  return nameRegex.test(clean(value));
}

export function isValidEmail(value: string): boolean {
  return emailRegex.test(clean(value).toLowerCase());
}

export function isValidPhone(value: string): boolean {
  const raw = clean(value);
  if (!phoneRegex.test(raw)) return false;
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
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
