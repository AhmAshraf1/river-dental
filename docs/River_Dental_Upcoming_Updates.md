# River Dental Training — Upcoming Updates (as of 22 Dec 2026)

Repo: `AhmAshraf1/river-dental`, `main` (latest code commit `acf2077`). CI: GitHub Actions on every push. Detailed status tables are in `docs/River_Dental_Project_Review.tex` / `.pdf`. From 17 Dec this Markdown file is the plan of record (no LaTeX/PDF copies).

## 0. Terms, privacy policy and rebrand (done 22 Dec)

- **Form submission error fixed.** Every public form failed since 17 Dec with "expected string, received null": the site sends `turnstileToken: null` while Turnstile is off. The API now accepts it; `turnstileNullToken.test.ts` guards it.
- **Terms:** `/terms/dentists` (Dentist and DSO forms) and `/terms/providers` (Provider form). Linked from the forms only, not the footer. Required checkbox on each form, also enforced by the API (`agreeTerms`).
- **Acceptance record:** `terms_accepted_at` + `terms_version` on `applications` and `dso_consultations` (migration `0007_terms_acceptance.sql`, already run); providers use `agreement_accepted_at` / `agreement_version`. Shown in Admin.
- **To change the wording:** edit `frontend/src/content/legal/*` and bump the version in `server/src/lib/terms.ts`.
- **Privacy policy:** `/privacy-policy`, linked in the footer under Company.
- **User Agreement:** hidden; `/user-agreement` redirects to `/terms/dentists`.
- **Homepage:** new "How it works" section with a dentists / providers switch (`components/home/HowItWorksTabs.tsx`, photos in `public/how-it-works`). The Three Pillars and the older four-step section are hidden, not deleted: `SHOW_PILLARS` / `SHOW_OLD_STEPS` in `Home.tsx`.
- **Name and logo:** River Dental Training everywhere (site, emails, certificates); `river-logo.png`, `river-logo-white.png`, `river-mark.png`.

## 1. What is finished (no action needed)

**Phase F — portal improvements for Admin, Dentist, DSO and Provider: done 17 Dec** (details in section 5).

**Before this round (up to 14 Dec)**

- Backend on Cloudflare Workers; Plan A and Plan B (provider earnings, strict masking, withdraw, admin bookings/materials/concierge, provider pipeline UI, password reset, mock data removed).
- Clinic role and portal removed; case logs recorded by an admin.
- Reset password flow on sign-in (not on sign-up).
- Form audit of every public and admin form.
- Unified forms: Dentist, DSO and Provider applications share one page layout (`FormPageShell`); the DSO form is now a page at `/for-dsos/apply`; one searchable country picker with automatic dial code in Apply, DSO, Sign-up and Provider.

**Phase D — Quality and safety nets (done 17 Dec)**

| Item | Status | Notes |
|---|---|---|
| D1 GitHub Actions | Done | `.github/workflows/ci.yml`: type-check + build (frontend), type-check + tests (server). Passing on `main`. |
| D2 API tests | Done | Vitest + Supertest, 140 tests, fake Supabase, network blocked in tests. Covers auth, applications, DSO, contact, provider flow, case logs, role guards, audit log, Turnstile, error handler. |
| D3 Playwright smoke tests | Done | `e2e/`, read-only (never submits). Ran against the live site from GitHub: passed. Runs daily and on demand. Admin test runs only once you add the secrets. |
| D4 Error monitoring | Done (Sentry optional) | Structured JSON error logs in Workers Logs with request id (`X-Request-Id`), no bodies or tokens. Branded 404 and error pages. Sentry switches on only when you add a DSN. |
| D5 Audit log | Code done, **needs migration** | Admin changes are recorded (secrets removed). Admin → Audit Log page. Shows "Run migration 0005" until you run it. |
| D6 Bot protection | Code done, **needs keys** | Turnstile on Apply, DSO, Provider, Contact and Sign-up; off until keys are set. WAF guide in `docs/cloudflare-waf.md`. |

**Phase E — Performance and experience (done 17 Dec)**

| Item | Status | Notes |
|---|---|---|
| Code splitting and API client | Done | First-load JavaScript 2.68 MB → 0.82 MB (gzip 623 kB → 243 kB). Pages load on demand; one automatic reload if a page file is missing after a redeploy. API calls cancel on page leave and reuse data for 30 s, cleared after any change and on sign-out. |
| Shared modal | Done | `AppModal`: focus trap, Escape, "Discard changes?" prompt. Used by Contact, provider proposal and case-log dialogs. `ReasonDialog` replaces both `window.prompt` calls in Provider Pipeline (stays open if the request fails). |
| Shared country picker in sign-up and provider wizard | Done | Shipped 14 Dec (`0dcb4ef`). |
| Accessibility and mobile | Done | Labels linked to fields, error messages announced, labelled icon buttons and calendar days, focus rings. Dashboards at phone width: tables scroll inside their card, mobile menu closes on Escape and returns focus. |
| Provider notifications and timeline; CSV export | Done | Provider request timeline and a notifications bell (no new table). CSV export on Leads and Commissions (Excel-safe, Arabic names kept). |

## 2. Your actions (needed, in this order)

### Domain move: riverdentaltraining.co.uk (done 20 Dec)

The site is live at `https://riverdentaltraining.co.uk` (`www` redirects to it) and the API at `https://api.riverdentaltraining.co.uk`. Verified: HTTPS, `www` redirect, API calls from the new domain (CORS), contact addresses `team@riverdentaltraining.co.uk`, daily smoke tests now run against the new domain (passing). Sending errors from Resend are now logged in Workers Logs.

- [x] DNS moved to Cloudflare (Hostinger nameservers changed).
- [x] Workers custom domains: site, `api.`; `www` record + redirect rule.
- [x] `CLIENT_URL`, `ALLOWED_ORIGINS` (API) and `VITE_API_URL` (site build) set and deployed.
- [x] Supabase Site URL and `/reset-password` redirect.
- [x] Email Routing on; site contact addresses switched to team@.
- [ ] **You:** confirm the test contact email (subject "Technical Support", from "Claude Email Test") reached `ADMIN_EMAIL`, and that an email sent to `team@riverdentaltraining.co.uk` reaches your inbox. Then delete the test enquiry in Admin → Enquiries.
- [ ] **Later (after about a week):** remove `ALLOWED_ORIGINS`, optionally turn off the `workers.dev` addresses, remove the old Supabase redirect URL, add the WAF rate-limit rule (`docs/cloudflare-waf.md`).
- [ ] **Deferred (near future): Turnstile.** Create the widget (hostnames `riverdentaltraining.co.uk`, `localhost`), then set `VITE_TURNSTILE_SITE_KEY` (site build) and `TURNSTILE_SECRET` (API) together and rebuild. Steps in `docs/cloudflare-waf.md`.

### Other actions

1. **Run `0005_audit_log.sql`** in the Supabase SQL Editor. Then Admin → Audit Log starts recording.
2. **Run `0006_portal_improvements.sql`** (after 0005). It turns on enquiry status/notes, DSO associate requests, provider profile change requests and decline reasons.
3. **Run migration `0003_retire_clinic_role.sql`** steps 1, 2, 3a and 4 (still open from last round). Step 6 can follow.
4. **Run only the read-only Step 1 of `0004_harden_user_roles.sql`** and tell me what it shows.
5. **Turnstile (deferred):** see the domain section above. Set both keys together; with only the secret, every form is rejected.
6. **Sentry (optional):** create a free project and set `SENTRY_DSN` (API secret) and `VITE_SENTRY_DSN` (frontend build variable). Without it, errors are still in Workers Logs.
7. **E2E admin test (optional):** add `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` as GitHub repository secrets, using a dedicated test admin account.
8. Supabase custom SMTP (Resend) for reset emails, if you decide to send from the domain (see Decisions).
9. Disable or change the seed accounts (`dentist@`, `dso@`, `clinic@riverdental.com`): Admin → Users now has Disable and Reset link. The `clinic@` user still has the retired clinic role.
10. Optional: run `0002_provider_earnings_unique.sql`.
11. Tell me when to delete the test data (contact row "TEST Claude Verification", declined application `RDP-49920C` and its photo). Delete Railway when you are ready.

## 3. Decisions needed

| Decision | Why it matters |
|---|---|
| Email confirmation at sign-up | Sign-up creates accounts without verifying the email. Turning on confirmation would make email-based linking (bookings, cohort members, DSO owners) safe and allow automatic booking links. |
| Send email from the domain | `no-reply@riverdentaltraining.co.uk` via Resend (a few DNS records in Cloudflare) and the same sender as Supabase custom SMTP: better delivery and no reset-email limits. Not chosen yet. |
| Free vs paid Workers plan (~$5/month) | Cron-based refund auto-flagging, PDF auto-generation, higher CPU budget |
| Migrations via Supabase CLI or manual SQL | Reproducible schema |
| Who records case logs if instructors should self-submit later | Option: tokenised per-booking instructor link (no login) |

## 4. Pinned — Phase C (Money): no work until you say go

- C1 Choose provider; design deposit and balance flow and webhooks.
- C2 Checkout, webhook handler, payment status on bookings, emailed receipts.
- C3 Commission accrual from paid bookings; provider payout records.

## 5. Phase F — Portal improvements (done 17 Dec)

Built in four waves (Sonnet and Haiku builders, Opus orchestrator, an Opus review after every wave). 308 API tests; CI green; each wave checked on the live site. Your decisions applied: providers see the applicant's name only once the project is **confirmed**; DSOs **request** associates and an admin approves.

**Features marked † need migration `0006_portal_improvements.sql`.** Until you run it they show a "run migration 0006" notice to admins and "not available yet" to DSOs and providers.

### Wave 1 — security and bugs

| Item | Status |
|---|---|
| Certificate access: admin, the owning dentist, or the owning DSO only; everyone else 403 | Done, verified live |
| Providers see applicant name and email only once the project is confirmed (requests, projects, history) | Done |
| Dentist portal shows the current/next booking (not the oldest); live "days until"; `/bookings/me/all` | Done |
| DSO: tabs follow the URL; certificate PDFs open; cohort CSV reports; one request for all certificates | Done |
| Provider Withdraw: proper confirm dialog with errors; "Pay Now" replaced by a payment note (until Phase C) | Done |

### Wave 2 — admin tools

| Item | Status |
|---|---|
| Admin → DSOs: organisations, owner link, cohorts, members, associate-request queue† | Done |
| Admin → Users: search, change role, disable/enable sign-in (blocked at once), send reset link; cannot change or disable yourself | Done, verified live |
| Admin → Enquiries: DSO consultations and contact messages with status, notes† and CSV | Done, verified live (list works now; status/notes need 0006) |
| "Create booking" on approved dentist leads | Done |
| Sign-up auto-linking of bookings by email | **Not done on purpose:** sign-up does not verify email, so auto-linking would let anyone claim another person's booking. Admins use "Create booking" after the dentist signs up. |

### Wave 3 — portal features

| Item | Status |
|---|---|
| Account settings in every portal: edit name/phone/country, change password (signs out other devices), sign out other devices | Done, verified live |
| Dentist → My Programs: past and upcoming programs with certificate downloads | Done |
| DSO → Requests: request associates (paste many), track status† | Done |
| Provider: "Not interested" on requests; profile change requests approved in Admin → Provider Apps → Profile changes†; earnings range, payout status, CSV | Done |

### Wave 4 — polish

| Item | Status |
|---|---|
| Admin → Destinations (add, edit, activate/deactivate) | Done |
| Admin overview: date range, lead → approved → booked → completed funnel, cards link to filtered lists | Done |
| Leads: bulk status (never touches approved leads; approve one at a time), export selected | Done |
| Dentist: program timeline, notifications bell (real dates), "Need help?" support requests into Enquiries | Done |
| DSO: per-cohort progress bars and CE credits | Done |
| Provider: proposal drafts saved automatically (cleared on sign-out); edit a proposal while it awaits admin review | Done |
| Provider email digest | Not in Phase F: needs scheduled jobs (paid Workers plan) |

## 6. Smaller follow-ups

**New from Phase F reviews**

- Admin lists (`/admin/leads`, monthly stats) load up to 1,000 rows; add server paging as data grows.
- DSO counts: cohort header "X/N completed" and the progress bar count certified members differently; align them.
- Provider proposal edit does not notify the admin, and always sends USD.
- Escape the name in the contact-message email template.
- When an admin changes a role, related records (DSO owner, provider profile) are not created or unlinked.
- Provider change-request queue: a second pending request is blocked; DSO requests have no pending cap.

**From Phase D/E reviews**

- Admin account creation (`POST /auth/register`) is not yet in the audit log; audit `changes` may hold names and notes from admin forms.
- `/provider-applications/upload-url` has no Turnstile check (rate-limited only).
- Thin loading bar when moving between pages (today the old page stays until the new one loads).
- Apply and Provider forms: link step error messages to their fields for screen readers.
- Audit log: confirm rows appear in production after the migration (depends on the response "finish" event in Workers).
- GitHub Actions: move `actions/checkout` and `setup-node` to versions on Node 24 (deprecation notice).

**Still open from earlier**

- Real database columns for DSO organisation/associate count and DSO country/state (stored in notes today).
- Apply: attach the user id only for dentist/DSO sessions; prefill email when signed in.
- Refund auto-flag cron and an orphaned-upload cleanup job for `provider-media`; set bucket limits (5 MB, image/PDF).
- Custom reset-email template using `token_hash` + `verifyOtp`.
- Keep users signed in on a brief `/auth/me` network failure.
- Require acceptance of the user agreement at sign-up (product decision).
- Unique index on `users.username` (check it exists).
- Refresh the claude.ai Project docs: remove `ClinicPortal.tsx`, re-upload changed files.

**Done since the last list:** shared modal and `window.prompt` replacement; shared country picker in sign-up and provider wizard.

## 7. Known test data and housekeeping

- Production still contains the contact row "TEST Claude Verification" and the declined application `RDP-49920C` with its storage object. Not deleted — awaiting your confirmation.
- The live smoke tests are read-only and create no data.
