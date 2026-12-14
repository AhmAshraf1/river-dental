> **Superseded (Dec 2026):** the `clinic` role/portal was removed; case logs are recorded by admin. Read role/route tables below with that in mind.

# Phase 8 — Polish & Security

## Goal
Harden the production-ready API: rate limiting, input sanitization, locked CORS, consistent error shape, structured logging, then deploy to Railway and wire the frontend to the live URL.

---

## New / Modified Files

```
server/
├── src/
│   ├── middleware/
│   │   ├── rateLimiter.ts        ← NEW
│   │   ├── sanitize.ts           ← NEW
│   │   └── errorHandler.ts       ← NEW
│   └── index.ts                  ← UPDATED (wires everything together)
├── railway.toml                   ← NEW
└── .env.example                   ← UPDATED (production keys)

frontend/
└── .env.production                ← NEW (Railway URL)
```

---

## Step 1 — Install new packages

```bash
cd server
npm install express-rate-limit morgan xss
npm install -D @types/morgan @types/xss
```

> `express-rate-limit` — rate limits per IP  
> `morgan` — HTTP request logging (writes to stdout, Railway captures it)  
> `xss` — strips HTML/JS injection from string inputs

---

## Step 2 — `src/middleware/rateLimiter.ts`

Three tiers of rate limits — public endpoints get the strictest treatment.

```typescript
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
```

---

## Step 3 — `src/middleware/sanitize.ts`

Strips XSS payloads from all string values in `req.body` recursively.

```typescript
import { Request, Response, NextFunction } from "express";
import xss from "xss";

// Recursively clean all strings in an object
function cleanObject(obj: unknown): unknown {
  if (typeof obj === "string") return xss(obj.trim());
  if (Array.isArray(obj))      return obj.map(cleanObject);
  if (obj !== null && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, cleanObject(v)])
    );
  }
  return obj; // number, boolean, null — leave untouched
}

export function sanitizeBody(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === "object") {
    req.body = cleanObject(req.body);
  }
  next();
}
```

---

## Step 4 — `src/middleware/errorHandler.ts`

Replaces the inline error handler in `index.ts` with a consistent `{ error, code }` shape.

```typescript
import { Request, Response, NextFunction } from "express";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

// Central error handler — MUST have 4 args so Express recognises it
export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode ?? 500;
  const code       = err.code       ?? "INTERNAL_ERROR";

  // Don't leak stack traces in production
  if (process.env.NODE_ENV !== "production") {
    console.error("[Error]", err.stack ?? err.message);
  }

  res.status(statusCode).json({
    error: err.message ?? "An unexpected error occurred.",
    code,
  });
}

// Helper — throw from any route handler: throw createError(403, "Forbidden", "FORBIDDEN")
export function createError(statusCode: number, message: string, code: string): AppError {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  err.code       = code;
  return err;
}
```

---

## Step 5 — Update `src/index.ts`

Replace the entire file — this wires in every new middleware and locks CORS to the production frontend domain.

```typescript
import express        from "express";
import cors           from "cors";
import morgan         from "morgan";
import dotenv         from "dotenv";

import { healthRouter }           from "./routes/health";
import { destinationsRouter }     from "./routes/destinations";
import { programsRouter }         from "./routes/programs";
import { applicationsRouter }     from "./routes/applications";
import { dsoConsultationsRouter } from "./routes/dsoConsultations";
import { authRouter }             from "./routes/auth";
import { adminRouter }            from "./routes/admin";

import { publicLimiter, authLimiter, apiLimiter } from "./middleware/rateLimiter";
import { sanitizeBody }   from "./middleware/sanitize";
import { errorHandler }   from "./middleware/errorHandler";

dotenv.config();

const app  = express();
const PORT = process.env.PORT ?? 3001;

// ── 1. CORS — locked to the exact frontend origin ──────────────────────────
const allowedOrigin = process.env.CLIENT_URL ?? "http://localhost:5173";

app.use(cors({
  origin: (origin, callback) => {
    // Allow no-origin requests (Postman, Railway health checks, curl)
    if (!origin) return callback(null, true);
    if (origin === allowedOrigin) return callback(null, true);
    callback(new Error(`CORS: origin '${origin}' not allowed`));
  },
  credentials: true,
  methods:     ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// ── 2. Logging ──────────────────────────────────────────────────────────────
// "combined" → Apache-style logs captured by Railway
// Use "dev" locally for coloured output
const logFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
app.use(morgan(logFormat));

// ── 3. Body parsing ─────────────────────────────────────────────────────────
app.use(express.json({ limit: "50kb" }));   // reject suspiciously large bodies

// ── 4. Input sanitization (runs before every route) ─────────────────────────
app.use(sanitizeBody);

// ── 5. Routes with rate limiters ────────────────────────────────────────────

// Public — strict limiter
app.use("/health",            publicLimiter, healthRouter);
app.use("/destinations",      publicLimiter, destinationsRouter);
app.use("/programs",          publicLimiter, programsRouter);
app.use("/applications",      publicLimiter, applicationsRouter);
app.use("/dso-consultations", publicLimiter, dsoConsultationsRouter);

// Auth — strictest limiter (brute-force protection)
app.use("/auth", authLimiter, authRouter);

// Protected — generous limiter (JWT required inside each router)
app.use("/admin", apiLimiter, adminRouter);

// ── 6. 404 fallback ──────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found", code: "NOT_FOUND" });
});

// ── 7. Centralised error handler (must be last) ──────────────────────────────
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`✅  River Dental API [${process.env.NODE_ENV ?? "development"}]`);
  console.log(`    http://localhost:${PORT}/health`);
});
```

---

## Step 6 — Verify all sensitive routes already have guards

Open each router file and confirm the first two lines are:

```typescript
router.use(authenticate as any);
router.use(requireRole("admin") as any);   // or "dentist" / "dso" / "clinic"
```

**Checklist — run `grep -r "authenticate" server/src/routes/`:**

| Route file        | Protected?                         |
|-------------------|------------------------------------|
| `admin.ts`        | ✅ authenticate + requireRole admin |
| `auth.ts`         | ❌ intentionally public              |
| `applications.ts` | ❌ intentionally public              |
| `destinations.ts` | ❌ intentionally public              |
| `programs.ts`     | ❌ intentionally public              |
| `dsoConsultations.ts` | ❌ intentionally public          |
| `health.ts`       | ❌ intentionally public              |

> If you added `bookings.ts`, `caseLogs.ts`, `certificates.ts`, `cohorts.ts`, `refunds.ts`, `materials.ts` in prior phases, make sure each has `router.use(authenticate as any)` at the top, plus the correct `requireRole`.

---

## Step 7 — TEST PHASE 8A (Security middleware)

Run the dev server:

```bash
cd server && npm run dev
```

### Test 1 — Rate limiter fires

```bash
# Hit /applications 51 times — the 51st should return 429
for i in $(seq 1 51); do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
    -X POST http://localhost:3001/applications \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com"}')
  echo "Request $i: $STATUS"
done
# Expect: first 50 return 422 (Zod validation fail), request 51 returns 429
```

### Test 2 — XSS sanitized

```bash
curl -s -X POST http://localhost:3001/applications \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "<script>alert(1)</script>",
    "lastName":  "Smith",
    "email":     "xss@test.com",
    "procedure": "Implant Placement",
    "experience": "1-3 years",
    "country":   "US",
    "timeline":  "3-6 months"
  }'
# Expect: response body shows firstName as "" (xss strips the tag entirely)
# NOT "<script>alert(1)</script>"
```

### Test 3 — CORS blocks wrong origin

```bash
curl -s -H "Origin: https://evil.com" \
  http://localhost:3001/health
# Expect: CORS error, no response body
```

### Test 4 — Admin route blocked without token

```bash
curl -s http://localhost:3001/admin/stats
# Expect: {"error":"Missing or invalid authorization header","code":"INTERNAL_ERROR"}
# (401 status)
```

### Test 5 — Morgan logs appear in terminal

Just hit any endpoint and confirm lines like:
```
GET /health 200 4.123 ms - 97
POST /applications 422 2.051 ms - 68
```
appear in your dev terminal.

### Test 6 — 404 returns correct shape

```bash
curl -s http://localhost:3001/does-not-exist
# Expect: {"error":"Route not found","code":"NOT_FOUND"}
```

✅ **All 6 pass → proceed to deploy.**

---

## Step 8 — Create `railway.toml`

In `server/` (next to `package.json`):

```toml
[build]
builder = "NIXPACKS"
buildCommand = "npm run build"

[deploy]
startCommand = "npm start"
healthcheckPath = "/health"
healthcheckTimeout = 30
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 3
```

> This tells Railway to run `tsc` on build, then `node dist/index.js` on start.

---

## Step 9 — Verify `package.json` scripts

Make sure `server/package.json` has:

```json
"scripts": {
  "dev":   "nodemon --watch src --ext ts --exec ts-node src/index.ts",
  "build": "tsc",
  "start": "node dist/index.js"
}
```

---

## Step 10 — Deploy to Railway

### 10a — Push your code to GitHub first

```bash
# From repo root
git add .
git commit -m "Phase 8 — security middleware + Railway config"
git push origin main
```

### 10b — Create Railway project

1. Go to [railway.app](https://railway.app) → **New Project**
2. Click **Deploy from GitHub repo**
3. Select your repo
4. Railway will detect `server/` — if it deploys the root, set **Root Directory** to `server` in **Settings → General**

### 10c — Set environment variables in Railway

In Railway → your service → **Variables**, add each of these:

```
NODE_ENV=production
PORT=3001

CLIENT_URL=https://your-frontend.vercel.app    ← your Vercel URL

SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...

RESEND_API_KEY=re_xxxx
ADMIN_EMAIL=admin@riverdental.com
FROM_EMAIL=no-reply@riverdental.com
```

> ⚠️ `CLIENT_URL` must be your exact production frontend URL — no trailing slash.

### 10d — Get your Railway URL

After deploy succeeds:
- Railway → your service → **Settings → Networking → Public URL**
- It will look like: `https://river-dental-api-production.up.railway.app`

### 10e — Confirm health check is green

```bash
curl https://river-dental-api-production.up.railway.app/health
# Expect:
# {"status":"ok","timestamp":"...","database":"connected","environment":"production"}
```

---

## Step 11 — Update frontend `.env.production`

Create `frontend/.env.production`:

```env
VITE_API_URL=https://river-dental-api-production.up.railway.app
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

> Vite automatically uses `.env.production` when you run `npm run build`. `.env` is used in `npm run dev`.

If you deploy frontend to Vercel, also set `VITE_API_URL` in **Vercel → Project → Settings → Environment Variables** (Production).

---

## Step 12 — TEST PHASE 8B (Production smoke tests)

Replace `RAILWAY_URL` with your actual Railway domain.

### Test 1 — Health check

```bash
curl https://RAILWAY_URL/health
# Expect: {"status":"ok","database":"connected","environment":"production"}
```

### Test 2 — Destinations load

```bash
curl https://RAILWAY_URL/destinations
# Expect: JSON array of 5 destinations
```

### Test 3 — Application submit (end-to-end)

```bash
curl -X POST https://RAILWAY_URL/applications \
  -H "Content-Type: application/json" \
  -d '{
    "firstName":   "Jane",
    "lastName":    "Doe",
    "email":       "jane@test.com",
    "phone":       "+1 555 000 0000",
    "procedure":   "Implant Placement",
    "experience":  "1-3 years",
    "country":     "US",
    "timeline":    "3-6 months"
  }'
# Expect: {"id":"<uuid>"}
# And: check Supabase Table Editor → applications — row appears
```

### Test 4 — Admin route blocked in production

```bash
curl https://RAILWAY_URL/admin/stats
# Expect: 401 {"error":"Missing or invalid authorization header","code":"INTERNAL_ERROR"}
```

### Test 5 — CORS blocks random origin in production

```bash
curl -H "Origin: https://attacker.com" https://RAILWAY_URL/health -v
# Expect: no Access-Control-Allow-Origin header — browser would block this
```

### Test 6 — Frontend loads from production API

1. Open your deployed frontend (Vercel URL)
2. Open Network tab in DevTools
3. Navigate to `/` — destinations request should go to your Railway URL, not `localhost:3001`
4. Navigate to `/apply` → submit a test application → check Supabase table

✅ **All 6 pass → Phase 8 complete. Backend is production-ready.**

---

## Summary of Changes

| File | Change |
|---|---|
| `src/middleware/rateLimiter.ts` | NEW — 3-tier rate limiting (public / auth / api) |
| `src/middleware/sanitize.ts` | NEW — recursive XSS strip on all `req.body` strings |
| `src/middleware/errorHandler.ts` | NEW — consistent `{ error, code }` shape + `createError` helper |
| `src/index.ts` | UPDATED — locked CORS, morgan logging, 50kb body limit, rate limiters per route group, `errorHandler` wired last |
| `railway.toml` | NEW — Railway build + start + healthcheck config |
| `frontend/.env.production` | NEW — points `VITE_API_URL` to Railway domain |

---

## Checklist

- [ ] Step 1 — Packages installed
- [ ] Step 2 — `rateLimiter.ts` created
- [ ] Step 3 — `sanitize.ts` created
- [ ] Step 4 — `errorHandler.ts` created
- [ ] Step 5 — `index.ts` updated
- [ ] Step 6 — All sensitive routes confirmed guarded
- [ ] **TEST 8A — All 6 local tests pass**
- [ ] Step 8 — `railway.toml` created
- [ ] Step 9 — `package.json` scripts verified
- [ ] Step 10 — Deployed to Railway + env vars set
- [ ] Step 11 — `frontend/.env.production` created
- [ ] **TEST 8B — All 6 production smoke tests pass**
