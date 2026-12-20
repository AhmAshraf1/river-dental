# RIVER Dental Education Platform

Multi-role dental training marketplace: public site and applications, plus portals for **admin**, **dentist**, **DSO** and **provider**.

## Stack
| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Radix/shadcn UI, React Router 7 |
| Backend | Express 5 + TypeScript, deployed as a **Cloudflare Worker** (`nodejs_compat`) |
| Database, auth, files | Supabase (Postgres + RLS, Auth, Storage) |
| Email | Resend |
| Hosting | Cloudflare Workers: `river-dental` (frontend static assets), `river-dental-api` (API) |

## Repository layout
```
frontend/            React app (Vite). Root directory of the `river-dental` Worker
  src/lib/api.ts       API base URL (VITE_API_URL), single source
  src/hooks/useApi.ts  useApi (GET) and apiCall (POST/PUT/DELETE) with Supabase token
  src/app/pages/       public/, auth/, dentist/, dso/, provider/, admin/
server/              Express API. Root directory of the `river-dental-api` Worker
  src/app.ts           Express app (shared by Node and Worker)
  src/index.ts         Node entry (local dev / Railway rollback)
  src/worker.ts        Cloudflare entry (httpServerHandler + waitUntil)
  src/routes/          One router per area
  src/lib/             supabase, email, keepAlive, certificates
  migrations/          SQL to run in the Supabase SQL Editor, in order
  wrangler.jsonc       Worker config
backend-docs/        Original phase plans, schema and RLS SQL, provider brief
```

## Roles and portals
| Role | Route | Purpose |
|---|---|---|
| dentist | `/dentist` | Program, payment status, concierge, materials, certificate |
| dso | `/dso` | Cohorts, completions, reports |
| provider | `/provider` | Requests, proposals, projects, history, earnings |
| admin | `/admin` | Leads, programs, cases, refunds, commissions, reps, provider applications |

Roles live in `public.users.role`. Admins are promoted in SQL: `update public.users set role='admin' where email='...';`

## Local development
```bash
cd frontend && npm install && npm run dev        # http://localhost:5173
cd server   && npm install && npm run dev        # http://localhost:3001 (Node)
cd server   && npm run cf:dev                    # same API inside the Workers runtime (uses .dev.vars)
```
Frontend `.env`: `VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
Server `.env` or `.dev.vars`: see `server/.dev.vars.example`.

## Environment variables
| Where | Name | Notes |
|---|---|---|
| API Worker (secret) | `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `RESEND_API_KEY` | Never in the frontend or in git |
| API Worker (variable) | `CLIENT_URL` | Main site origin, no trailing slash: `https://riverdentaltraining.co.uk`. Used for CORS and links in emails |
| API Worker (variable, optional) | `ALLOWED_ORIGINS` | Extra allowed origins, comma-separated (e.g. the old `workers.dev` address during the domain move) |
| API Worker (variable) | `FROM_EMAIL`, `ADMIN_EMAIL` | Sender and admin notification address |
| API Worker (variable, optional) | `CERT_AUTO_GENERATE` | `true` generates certificate PDFs on confirm (needs more CPU than the free plan); default is manual upload |
| Frontend Worker (**build** variable) | `VITE_API_URL` (`https://api.riverdentaltraining.co.uk`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Baked in at build time; rebuild after changing |

### Bot protection (Cloudflare Turnstile, optional)
| Where | Name | Notes |
|---|---|---|
| API Worker (secret) | `TURNSTILE_SECRET` | If unset, verification is skipped (safe rollout). If set, public forms fail closed without a valid token |
| Frontend Worker (**build** variable) | `VITE_TURNSTILE_SITE_KEY` | Public site key; if unset the widget is hidden and forms do not require it. Set both or neither |

Setup steps and recommended WAF rate-limiting rules: [`docs/cloudflare-waf.md`](docs/cloudflare-waf.md).

## Deployment
Both Workers build from `main` through Cloudflare Workers Builds.
- `river-dental`: root `frontend`, build `npm install && npm run build`, assets from `dist`.
- `river-dental-api`: root `server`, build `npm install`, deploy `npx wrangler deploy`.
Workers limits to keep in mind (free plan): 10 ms CPU per request, no global-scope timers, no `eval`. Fire-and-forget work must go through `keepAlive()` so it is registered with `waitUntil`.

## Key flows
- **Dentist**: `/apply` -> admin approves lead -> booking created -> dentist portal.
- **Case logs and certificates**: admin records the instructor-reported case log (Admin > Case Tracking) -> admin confirms -> certificate record created -> admin uploads the PDF (Admin > Case Tracking) -> dentist is emailed and downloads via a 60 s signed URL.
- **Refunds**: flag when actual cases are below the minimum; 7-day decision and 14-day payout deadlines; commissions go on hold.
- **Provider onboarding**: `/provider-apply` (10 steps, files go straight to the private `provider-media` bucket) -> admin reviews in Provider Apps -> approve creates the provider account row.
- **Provider pipeline**: admin routes requests to providers -> provider proposes -> admin approves -> applicant confirms -> project -> earnings.

## API overview
All protected routes need `Authorization: Bearer <Supabase access token>`.
- Public: `/health`, `/destinations`, `/programs`, `/applications`, `/dso-consultations`, `/contact`, `/provider-applications` (+ `/upload-url`)
- Auth: `/auth/signup`, `/auth/login`, `/auth/me`, `/auth/register` (admin)
- Dentist: `/bookings/me`, `/bookings/:id/checklist/:itemId`, `/certificates/booking/:id`, `/certificates/:id/pdf-url`
- DSO: `/dso/profile`, `/dso/cohorts`
- Admin: `/case-logs` (list, eligible-bookings, record), `/case-logs/:id/confirm|flag`; admin and dentist:, `/refunds`, `/certificates` (list, upload-url, PUT pdf)
- Provider: `/provider/me|metrics|requests|projects|history|earnings`, `POST /provider/requests/:id/proposals`
- Admin: `/admin/stats|monthly-stats|leads|programs|reps|commissions|providers|proposals|projects`, `/admin/provider-applications`

## Security notes
CORS is locked to `CLIENT_URL`; input is sanitised; routes use `authenticate` + `requireRole`; RLS is enabled on all tables. The in-memory rate limiter is per Worker instance, so add Cloudflare WAF rate-limit rules for `/auth/login` and `/auth/signup`.

## Roadmap
See the project review document. Next: provider earnings and withdraw, password reset, admin booking and material management, removal of remaining mock data, payments, tests and CI.

## Retired roles

The `clinic` role and portal were removed in Dec 2026. Case logs are now recorded by an admin in **Admin > Case Tracking** from the instructor's report. Accounts that still hold the `clinic` role receive `403 ROLE_RETIRED` from the API and are signed out of the app. Optional cleanup SQL (commented, run by hand): `server/migrations/0003_retire_clinic_role.sql`; optional role hardening: `0004_harden_user_roles.sql`.
