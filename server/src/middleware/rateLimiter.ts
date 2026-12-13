import { Request, Response, NextFunction, RequestHandler } from "express";

// Lightweight fixed-window rate limiter.
//
// Replaces express-rate-limit: its memory store starts a timer when the limiter
// is created, which Cloudflare Workers forbids at module load. This version uses
// no timers (expired entries are swept lazily).
//
// NOTE: counts live in memory, i.e. per Worker instance. That makes this a
// best-effort guard against bursts, not a hard global limit. For real brute-force
// protection add a Cloudflare rate-limiting rule on /auth/login and /auth/signup
// (Dashboard → Security → WAF → Rate limiting rules).

interface LimiterOptions {
  windowMs: number;
  max: number;
  message: { error: string; code: string };
}

function clientIp(req: Request): string {
  // Cloudflare sets cf-connecting-ip to the real visitor IP.
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf) return cf;
  return req.ip ?? "unknown";
}

function createLimiter({ windowMs, max, message }: LimiterOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = 0;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();

    // Drop expired entries at most once per window to keep memory bounded
    if (now - lastSweep > windowMs) {
      for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
      lastSweep = now;
    }

    const key = clientIp(req);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    const resetSeconds = Math.max(0, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - entry.count)));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(resetSeconds));
      res.status(429).json(message);
      return;
    }
    next();
  };
}

// ── Public / unauthenticated endpoints ─────────────────────────────────────
// Apply.tsx submit, DSO consultation, destinations, programs
export const publicLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 50,                      // 50 requests per IP per window
  message: { error: "Too many requests. Please wait and try again.", code: "RATE_LIMITED" },
});

// ── Auth endpoints — stricter to prevent brute-force ────────────────────────
export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 10,                      // only 10 login attempts per IP per window
  message: { error: "Too many login attempts. Please wait 15 minutes.", code: "AUTH_RATE_LIMITED" },
});

// ── Authenticated API — generous but still capped ───────────────────────────
export const apiLimiter = createLimiter({
  windowMs: 60 * 1000,         // 1 minute
  max: 200,                     // 200 requests per IP per minute
  message: { error: "Request rate exceeded. Please slow down.", code: "RATE_LIMITED" },
});


// ── Public file-upload URL requests (provider application) ──────────────────
export const uploadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: { error: "Too many upload requests. Please wait and try again.", code: "RATE_LIMITED" },
});
