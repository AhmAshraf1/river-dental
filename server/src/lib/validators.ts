import { z } from "zod";

// Unicode-aware person name: letters (any script), spaces, ' ’ - . (e.g. "Dr. Jane O’Brien-Núñez")
export const nameRegex  = /^[\p{L}\p{M}]+(?:[ '’.-]+[\p{L}\p{M}]+)*\.?$/u;
// Phone: optional +, digits, spaces, dashes, parentheses (frontend sends E.164)
export const phoneRegex = /^\+?[0-9 ()-]{8,20}$/;

export const LIMITS = { name: 60, email: 254, org: 120, short: 200, long: 2000, message: 5000 } as const;

// Passwords are never trimmed (leading/trailing spaces would lock the user out);
// they are rejected instead. Max 72 = bcrypt limit.
export const passwordSchema = z.string()
  .min(8,  "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .refine(v => v === v.trim(), "Password cannot start or end with a space")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter")
  .regex(/[0-9]/, "Password must contain a number")
  .regex(/[^A-Za-z0-9]/, "Password must contain a symbol");
