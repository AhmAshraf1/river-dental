# River Dental — Upcoming Updates (as of 17 Dec 2026)

Repo: `AhmAshraf1/river-dental`, `main` (latest code commit `2a90753`). CI: GitHub Actions on every push. Detailed status tables are in `docs/River_Dental_Project_Review.tex` / `.pdf`. From 17 Dec this Markdown file is the plan of record (no LaTeX/PDF copies).

## 1. What is finished (no action needed)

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

1. **Run `0005_audit_log.sql`** in the Supabase SQL Editor. Then Admin → Audit Log starts recording.
2. **Run migration `0003_retire_clinic_role.sql`** steps 1, 2, 3a and 4 (still open from last round). Step 6 can follow.
3. **Run only the read-only Step 1 of `0004_harden_user_roles.sql`** and tell me what it shows.
4. **Turnstile:** create a widget in Cloudflare (hostnames: the frontend `workers.dev` host and `localhost`), then set `VITE_TURNSTILE_SITE_KEY` as a build variable on the `river-dental` Worker and `TURNSTILE_SECRET` as a secret on `river-dental-api`. Set **both together**; with only the secret, every form is rejected. Steps in `docs/cloudflare-waf.md`.
5. **Sentry (optional):** create a free project and set `SENTRY_DSN` (API secret) and `VITE_SENTRY_DSN` (frontend build variable). Without it, errors are still in Workers Logs.
6. **E2E admin test (optional):** add `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` as GitHub repository secrets, using a dedicated test admin account.
7. In Supabase → Authentication → URL Configuration, add the `/reset-password` redirect URLs; set up custom SMTP (Resend).
8. Rotate or disable seed accounts listed in `backend-docs`.
9. Optional: run `0002_provider_earnings_unique.sql`.
10. Tell me when to delete the test data (contact row "TEST Claude Verification", declined application `RDP-49920C` and its photo). Delete Railway when you are ready.

## 3. Decisions needed

| Decision | Why it matters |
|---|---|
| **Provider sees applicant names before approval?** | `/provider/projects` and `/provider/history` return the applicant's name once a proposal is submitted; only `/provider/requests` is masked. The new bell and timeline show this name. Mask both if identity must stay hidden until approval. |
| Phase F order and scope (section 5) | Which portal work comes first; whether DSOs may add associates themselves |
| Custom domain for the site | Cloudflare WAF rate-limit rules need a zone; `workers.dev` cannot have them. In-app rate limits stay on meanwhile. |
| Free vs paid Workers plan (~$5/month) | Cron-based refund auto-flagging, PDF auto-generation, higher CPU budget |
| Migrations via Supabase CLI or manual SQL | Reproducible schema |
| Who records case logs if instructors should self-submit later | Option: tokenised per-booking instructor link (no login) |

## 4. Pinned — Phase C (Money): no work until you say go

- C1 Choose provider; design deposit and balance flow and webhooks.
- C2 Checkout, webhook handler, payment status on bookings, emailed receipts.
- C3 Commission accrual from paid bookings; provider payout records.

## 5. Phase F — Portal improvements (proposed, not started)

Review of the four portals on 17 Dec 2026: **Admin**, **Dentist**, **DSO** and **Provider**. (The provider portal exists at `/provider`: overview, requests, projects, history, earnings, profile.) Items are grouped by priority: **P1** = bug or security gap, fix first; **P2** = missing feature that blocks real use; **P3** = polish. Nothing here is built yet; it follows the usual flow (plan approved by you → build → Opus review → live check).

### F0 — Fixes across portals (P1, do first)

| # | Issue | Where | Fix |
|---|---|---|---|
| F0.1 | **Any signed-in role can read any certificate.** `GET /certificates/booking/:id` and `GET /certificates/:id/pdf-url` only check ownership when the role is `dentist`; a provider or a DSO from another organisation passes. | `server/src/routes/certificates.ts` | Allow admin; dentist only for own booking; DSO only when the booking belongs to one of its cohorts; everyone else 403. Add tests. |
| F0.2 | No account page in any portal: users cannot change their password, name or phone after sign-up. | all portals | Shared **Account settings** page (`/account`) linked from every sidebar: edit name/phone (with the shared country picker), change password, sign out of other sessions. |
| F0.3 | Withdraw/confirm actions still use `window.confirm` and fail silently on error. | `ProviderDashboard.tsx` withdraw | Use `AppModal` confirm and show the error message. |

### Admin portal (`/admin`)

| P | Improvement | Why |
|---|---|---|
| P2 | **DSO and cohort management**: create a DSO organisation, link the DSO user, create cohorts, add/remove associates, attach bookings. | Today no screen or API creates `dsos`, `cohorts` or `cohort_members`; the DSO portal only works with rows entered by hand in Supabase ("DSO profile not found" otherwise). |
| P2 | **User management**: list users by role, search, change role (admin only), disable/enable sign-in, resend invite or reset link. | Seed accounts, retired clinic users and test users can only be handled in Supabase today. |
| P2 | **Enquiries inbox**: DSO consultation requests and Contact messages as admin lists with status (new / contacted / closed), notes and CSV export. | They are only emailed today; nothing is tracked. |
| P2 | **Booking creation and linking**: a booking is created only when a lead is approved *and* an account with the same email already exists. Add "Create booking" from a lead, and auto-link when the dentist signs up later. | Dentists who sign up after approval have no booking. |
| P3 | Destinations management (add/edit destinations used by Programs). | Destinations are read-only today. |
| P3 | Overview: date-range filter, conversion funnel (lead → approved → booked → completed), links from each card to the filtered list. | Better daily use. |
| P3 | Bulk actions on Leads (status change, export selected) and saved filters. | Speed. |

### Dentist portal (`/dentist`)

| P | Improvement | Why |
|---|---|---|
| P1 | **Shows the wrong booking for returning dentists**: `/bookings/me` returns the *oldest* booking (`limit 1`, oldest first). | A second program is never shown. Return the current/next booking, and list past bookings. |
| P1 | **"Days until" is frozen**: `days_until` is stored when the booking is created and never updated. | Compute it from the start date when read. |
| P2 | **My programs** list: past and upcoming bookings, each with its report and certificate. | Follows from the fix above. |
| P2 | "Pay Now" button does nothing. | Until Phase C, replace it with clear payment instructions or "Our team will contact you"; wire it in Phase C. |
| P3 | Program timeline (applied → approved → booked → travel → completed → certified), like the provider timeline. | Clear status at a glance. |
| P3 | Notifications bell (materials released, checklist items due, certificate ready). | Fewer support emails. |
| P3 | Refund/support request form linked to the booking (writes a request admins see). | Today it is email only. |

### DSO portal (`/dso`)

| P | Improvement | Why |
|---|---|---|
| P1 | **Download buttons do nothing**: "Download Report" (Cohorts tab) and "Download" (Reports tab) have no action. | Build cohort and associate reports (CSV now; PDF later with the PDF work), or hide the buttons until ready. |
| P1 | **Certificate PDF link is broken**: it points to `/certificates/:id/pdf`, which does not exist, and a plain link cannot send the sign-in token. | Use `/certificates/:id/pdf-url` like the dentist portal (after F0.1 allows DSO access to its own associates). |
| P2 | Tabs are not linked to the URL: `/dso/cohorts`, `/dso/completions`, `/dso/reports` all open Overview. | Read the tab from the URL, as the dentist and provider portals do. |
| P2 | Certificates are fetched one request per associate. | Add one endpoint that returns all certificates for the DSO's cohorts. |
| P2 | Request a new cohort / add associates from the portal (goes to admin for approval). | Today the DSO must email. |
| P3 | Per-cohort progress (booked, travelled, completed, certified), CE credits total, spend summary (after Phase C). | Value for DSO managers. |
| P3 | Error screen shows raw codes ("404"); use friendly text only. | Polish. |

### Provider portal (`/provider`)

| P | Improvement | Why |
|---|---|---|
| P1 | Applicant name visible before approval on Projects and History (see Decisions). | Decide, then mask like `/provider/requests` if needed. |
| P2 | **Profile can't be updated**: the Profile tab is read-only. Allow editing contact details, capacity, specialties and payout details, and uploading renewed credentials (changes go to admin for approval). | Providers must email today. |
| P2 | "Not interested" / decline a request, with an optional reason. | Lets admins re-route faster; improves the acceptance-rate metric. |
| P2 | Earnings: date-range filter (fixed to 6 months today), payout status per item, CSV export. | Bookkeeping. |
| P3 | Proposal drafts (save and finish later) and edit while still pending admin review. | Fewer withdrawn proposals. |
| P3 | Notifications by email digest as well as the bell. | Providers who rarely sign in. |

### Suggested order

1. **F0** (security and shared fixes) together with the Dentist P1 and DSO P1 items: small, high value.
2. **Admin P2**: DSO/cohort management, users, enquiries inbox, booking linking. These unblock the DSO portal and real operations.
3. **Portal P2** items (dentist programs list, DSO URL tabs and requests, provider profile editing and decline).
4. **P3** polish, then Phase C hooks (Pay Now, spend summaries) when Phase C starts.

Needs from you before F starts: approve this order; decide the provider name masking; say whether DSOs may add associates themselves or only request it.

## 6. Smaller follow-ups

**New from Phase D/E reviews**

- Admin account creation (`POST /auth/register`) is not yet in the audit log; audit `changes` may hold names and notes from admin forms.
- `/provider-applications/upload-url` has no Turnstile check (rate-limited only).
- Thin loading bar when moving between pages (today the old page stays until the new one loads).
- Apply and Provider forms: link step error messages to their fields for screen readers.
- Audit log: confirm rows appear in production after the migration (depends on the response "finish" event in Workers).
- GitHub Actions: move `actions/checkout` and `setup-node` to versions on Node 24 (deprecation notice).
- Admin lists for DSO consultations and contact messages do not exist (they are emailed only); add them, with CSV export, if wanted.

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
