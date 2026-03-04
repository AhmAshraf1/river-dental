import rateLimit from "express-rate-limit";

// ── Public / unauthenticated endpoints ─────────────────────────────────────
// Apply.tsx submit, DSO consultation, destinations, programs
export const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 50,                      // 50 requests per IP per window
  standardHeaders: true,        // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false,
  message: { error: "Too many requests. Please wait and try again.", code: "RATE_LIMITED" },
});

// ── Auth endpoints — stricter to prevent brute-force ────────────────────────
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 10,                      // only 10 login attempts per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait 15 minutes.", code: "AUTH_RATE_LIMITED" },
});

// ── Authenticated API — generous but still capped ───────────────────────────
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,         // 1 minute
  max: 200,                     // 200 requests per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Request rate exceeded. Please slow down.", code: "RATE_LIMITED" },
});