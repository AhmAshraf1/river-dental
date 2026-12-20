# Bot protection and Cloudflare rate limiting

Three layers protect the public forms and auth endpoints:

1. **Cloudflare Turnstile** on the public forms (this repo, optional until keys are set).
2. **In-app rate limiters** (`server/src/middleware/rateLimiter.ts`), best-effort and per Worker instance.
3. **Cloudflare WAF rate-limiting rules** on the `riverdentaltraining.co.uk` zone (possible once the domain's DNS is on Cloudflare).

## 1. Turnstile (works on workers.dev)

Turnstile is free and does not need a custom domain.

1. Cloudflare dashboard -> **Turnstile** -> **Add widget**.
2. Widget name: `river-dental`. Hostnames: `riverdentaltraining.co.uk`, `river-dental.home-dashboard-381.workers.dev` (while it is still used) and `localhost`.
3. Widget mode: **Managed**. Create it, then copy the **Site key** (public) and **Secret key** (private).
4. Frontend Worker `river-dental` -> Settings -> **Build** -> Variables and secrets -> add build variable `VITE_TURNSTILE_SITE_KEY` = site key. This is read at build time, so trigger a new build/deploy afterwards.
5. API Worker `river-dental-api` -> Settings -> Variables and secrets -> add **secret** `TURNSTILE_SECRET` = secret key. Never commit it.
6. Local dev: put `VITE_TURNSTILE_SITE_KEY` in `frontend/.env.local` and `TURNSTILE_SECRET` in `server/.dev.vars`. Cloudflare publishes dummy test keys (see the Turnstile docs, "Testing") for automated tests; use those rather than real keys in CI.

Behaviour:
- `TURNSTILE_SECRET` unset: the API skips verification (safe rollout). `VITE_TURNSTILE_SITE_KEY` unset: the widget is hidden and forms are not blocked.
- Both set: forms must carry a valid `turnstileToken`; otherwise the API answers `400` with `code: "TURNSTILE_FAILED"` and the form resets the widget. The API fails closed on Cloudflare timeouts or network errors (5 s timeout).
- Roll out in order: set the secret and site key together. If only the secret is set, every submission is rejected because the browser has no widget to produce a token.

Protected routes: `POST /applications`, `/dso-consultations`, `/contact`, `/provider-applications`, `/auth/signup`. `POST /auth/login` and `/provider-applications/upload-url` are not covered by Turnstile (rely on rate limits).

## 2. In-app limiters (already in place)

Defined in `server/src/middleware/rateLimiter.ts` and mounted in `server/src/app.ts`:

| Limiter | Window | Max per IP | Used on |
|---|---|---|---|
| `publicLimiter` | 15 min | 50 | `/applications`, `/dso-consultations`, `/contact`, `/provider-applications`, `/destinations`, `/programs` |
| `authLimiter` | 15 min | 10 | `/auth/login`, `/auth/signup` |
| `uploadLimiter` | 15 min | 8 | `/provider-applications/upload-url` |
| `apiLimiter` | 1 min | 200 | authenticated and admin routes |

Counts are held in Worker memory, so each isolate counts separately and counters reset when an isolate is recycled. Treat them as burst protection, not a hard limit.

## 3. Cloudflare WAF rate-limiting rules

**Limitation (important):** zone-level WAF features, including custom and rate-limiting rules, apply to a **zone**, meaning a domain you have added to Cloudflare. A `*.workers.dev` subdomain is not a zone you control, so these rules cannot be attached to `river-dental-api.home-dashboard-381.workers.dev`. Until a custom domain is attached to the API Worker (Workers -> Settings -> Domains & Routes -> Add custom domain, with the domain's DNS on Cloudflare), only layers 1 and 2 above are active.

The API is served from `api.riverdentaltraining.co.uk` once Step 3 of the domain move is done, add these under that zone: **Security -> WAF -> Rate limiting rules**. Match on the hostname as well as the path so the rules only affect the API.

| Rule name | Expression (edit hostname) | Characteristic | Rate | Action |
|---|---|---|---|---|
| auth-brute-force | `http.host eq "api.riverdentaltraining.co.uk" and http.request.method eq "POST" and http.request.uri.path in {"/auth/login" "/auth/signup"}` | IP | 5 requests / 1 min | Block 10 min |
| public-forms | `http.host eq "api.riverdentaltraining.co.uk" and http.request.method eq "POST" and http.request.uri.path in {"/applications" "/dso-consultations" "/contact" "/provider-applications"}` | IP | 10 requests / 1 min | Block 1 min (or Managed Challenge) |
| provider-upload-url | `http.host eq "api.riverdentaltraining.co.uk" and http.request.method eq "POST" and http.request.uri.path eq "/provider-applications/upload-url"` | IP | 20 requests / 1 min | Block 1 min |

If the frontend is also on the custom domain, consider enabling Bot Fight Mode (Security -> Bots), which is available on the free plan.

### Free-plan constraints (verify before relying on this)

From memory of Cloudflare's published limits, and not confirmed against the dashboard at the time of writing:
- The Free plan includes a small number of rate-limiting rules (believed to be **1 rule**), with a fixed counting characteristic (IP) and a short selectable period (believed to be **10 seconds**, with a mitigation timeout of 10 seconds). If this is right, the 1-minute and 10-minute settings above are not available on Free, and the three rules cannot all be created.
- Longer periods, more rules and custom block durations are believed to need a paid plan.
- Check **Security -> WAF -> Rate limiting rules -> Create rule** and the current "Rate limiting rules" page in Cloudflare's docs for the limits on your plan.

Practical free-plan fallback: create the single rule for `/auth/login` and `/auth/signup` (the highest-risk endpoints) using the longest period the dashboard allows, and keep the in-app limiters plus Turnstile for the public forms. If the plan allows only a 10 s period, scale the threshold to it (for example 3 requests / 10 s per IP) and accept the short block duration.
