> **Superseded (Dec 2026):** the `clinic` role/portal was removed; case logs are recorded by admin. Read role/route tables below with that in mind.

# River Dental — Backend Plan & Full Documentation

---

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Frontend Architecture Summary](#2-frontend-architecture-summary)
3. [What mockData.ts Replaces (and What the Backend Provides)](#3-what-mockdatats-replaces)
4. [Tech Stack Decision](#4-tech-stack-decision)
5. [Backend Build Plan — Step by Step](#5-backend-build-plan)
6. [Database Schema Summary](#6-database-schema-summary)
7. [API Reference](#7-api-reference)
8. [Auth & Role System](#8-auth--role-system)
9. [Email Notification Map](#9-email-notification-map)
10. [File Storage Plan](#10-file-storage-plan)
11. [Business Logic Rules](#11-business-logic-rules)
12. [Frontend → Backend Migration Checklist](#12-frontend--backend-migration-checklist)
13. [Environment Variables](#13-environment-variables)

---

## 1. Project Overview

**River Dental Education** is a clinical training platform for dentists and DSOs. It has four distinct portals:

| Portal | Path | Users |
|---|---|---|
| Public site | `/` | Visitors, applicants |
| Dentist Portal | `/dentist` | Enrolled dentists |
| DSO Portal | `/dso` | DSO admin accounts |
| Admin (HQ) | `/admin` | River Dental staff |
| Clinic Portal | `/clinic` | Partner clinic instructors |

**Core workflow:**
```
Visitor applies → Admin reviews lead → Admin approves & creates booking
→ Dentist sees portal → Program runs → Instructor submits case log
→ Admin confirms cases → Certificate issued (or refund triggered)
```

---

## 2. Frontend Architecture Summary

### Pages and their data needs

| Page | File | Data Source (currently) | Needs backend? |
|---|---|---|---|
| Home | `Home.tsx` | `DESTINATIONS` from mockData | ✅ Yes (destinations list) |
| For Dentists | `ForDentists.tsx` | Static content | ❌ No |
| For DSOs | `ForDSOs.tsx` | Static content | ❌ No |
| Destinations | `Destinations.tsx` | Static hardcoded | ✅ Yes |
| About | `About.tsx` | Static | ❌ No |
| Apply | `Apply.tsx` | Form — no fetch yet | ✅ Yes (POST /applications) |
| Login | `Login.tsx` | Hardcoded role buttons | ✅ Yes (replace with real auth) |
| Dentist Dashboard | `DentistDashboard.tsx` | `DENTIST_PROFILE` from mockData | ✅ Yes |
| DSO Dashboard | `DSODashboard.tsx` | `DSO_PROFILE` from mockData | ✅ Yes |
| Admin Overview | `AdminOverview.tsx` | `ADMIN_STATS`, `LEADS`, etc. | ✅ Yes |
| Admin Leads | `AdminLeads.tsx` | `LEADS` from mockData | ✅ Yes |
| Admin Programs | `AdminPrograms.tsx` | `PROGRAMS` from mockData | ✅ Yes |
| Admin Cases | `AdminCases.tsx` | `CASES` from mockData | ✅ Yes |
| Admin Refunds | `AdminRefunds.tsx` | `REFUND_FLAGS` from mockData | ✅ Yes |
| Admin Commissions | `AdminCommissions.tsx` | `COMMISSIONS`, `REPS` | ✅ Yes |
| Admin Reps | `AdminReps.tsx` | `REPS` from mockData | ✅ Yes |
| Clinic Portal | `ClinicPortal.tsx` | `CLINIC_SUBMISSION` from mockData | ✅ Yes |

### Routes structure (`routes.ts`)
- Public layout wraps all public pages
- Dashboard layout wraps dentist/dso/admin portals with role-specific nav
- Clinic portal has no layout wrapper (standalone)
- Login is standalone

---

## 3. What mockData.ts Replaces

Yes — once the backend is live, **mockData.ts becomes almost entirely unused**. Here's the mapping:

| mockData export | Replaced by |
|---|---|
| `BRAND` | Static constants or CMS — keep in frontend |
| `PROGRAMS` | `GET /programs` |
| `DESTINATIONS` | `GET /destinations` |
| `LEADS` | `GET /admin/leads` |
| `DENTIST_PROFILE` | `GET /bookings/me` |
| `DSO_PROFILE` | `GET /dso/profile` + `GET /cohorts/dso/:id` |
| `ADMIN_STATS` | `GET /admin/stats` |
| `REPS` | `GET /reps` |
| `CASES` | `GET /case-logs` |
| `COMMISSIONS` | `GET /commissions` |
| `REFUND_FLAGS` | `GET /refunds` |
| `CLINIC_SUBMISSION` | `GET /case-logs?clinic=:id` |

**What stays static (no backend needed):**
- `BRAND` object
- Nav links in `PublicLayout.tsx`
- `PILLAR_DATA`, `BENEFITS`, `TESTIMONIALS`, `STATS` in `Home.tsx` and `ForDentists.tsx`
- `EXPERIENCE_LEVELS` in `ForDentists.tsx`
- `DSO_BENEFITS`, `PROCESS_STEPS` in `ForDSOs.tsx`

---

## 4. Tech Stack Decision

### Recommended

| Layer | Technology | Why |
|---|---|---|
| **Database** | PostgreSQL via **Supabase** | Auth, storage, real-time, hosted |
| **Auth** | Supabase Auth (JWT) | Role management, email confirm, sessions |
| **Backend** | **Node.js + Express + TypeScript** | Familiar, flexible, matches schema well |
| **Validation** | Zod | Runtime type safety on all inputs |
| **Email** | **Resend** | Modern, simple, React Email compatible |
| **File Storage** | Supabase Storage | Certificates, materials PDFs |
| **PDF Generation** | Puppeteer or `pdf-lib` | Certificates, DSO reports |
| **Scheduling** | `node-cron` | Auto-flag refunds daily |
| **Hosting** | **Railway** (backend) + Vercel (frontend) | Simple deploys, free tiers |

### Why Supabase over raw Postgres
- Gives you Auth (JWT + roles) out of the box
- Row Level Security (RLS) policies protect data per role
- Dashboard to inspect data during development
- Storage bucket for PDF materials/certificates
- No extra infrastructure to manage

---

## 5. Backend Build Plan

### Phase 0 — Setup (Day 1)
**Goal: working skeleton with DB connection**

- [ ] Create Supabase project
- [ ] Run database schema SQL (all 16 tables)
- [ ] Scaffold Express app with TypeScript (`tsconfig`, `nodemon`, `ts-node`)
- [ ] Install packages: `express`, `@supabase/supabase-js`, `zod`, `cors`, `dotenv`, `resend`
- [ ] Set up `.env` with Supabase URL + service key
- [ ] Create `src/lib/supabase.ts` and `src/lib/email.ts`
- [ ] Seed destinations and programs tables from current mockData values
- [ ] Test DB connection with a health check endpoint `GET /health`

---

### Phase 1 — Public API (Days 2–3)
**Goal: Apply form works end-to-end**

- [ ] `GET /destinations` → replaces `DESTINATIONS` in Home + Destinations page
- [ ] `GET /programs` → replaces `PROGRAMS` in AdminPrograms and Programs page
- [ ] `POST /applications` → wire up `Apply.tsx` submit button
  - Validate with Zod
  - Insert to DB
  - Send confirmation email to applicant
  - Send notification email to admin
  - Resolve rep code if present in query string (`?ref=JW-2024`)
- [ ] `POST /dso-consultations` → wire up DSO consultation modal submit

**Frontend changes needed:**
- `Apply.tsx`: replace `setSubmitted(true)` with `fetch('/api/applications', {...})`
- `ForDSOsApply.tsx`: replace `setSubmitted(true)` with `fetch('/api/dso-consultations', {...})`

---

### Phase 2 — Auth System (Days 4–5)
**Goal: real login with roles**

- [ ] Supabase Auth setup: email/password sign-in
- [ ] `users` table populated on first login via Supabase trigger
- [ ] Auth middleware (`authenticate.ts`) — verify JWT, attach `req.user`
- [ ] Role guard middleware (`requireRole.ts`)
- [ ] `POST /auth/register` — used by admin to create dentist/clinic accounts
- [ ] `POST /auth/login` → returns Supabase session token
- [ ] `GET /auth/me` → returns user + role

**Supabase RLS Policies to create:**
```sql
-- Dentists can only see their own bookings
CREATE POLICY "dentist own booking" ON bookings
  FOR SELECT USING (auth.uid() = user_id);

-- Admins can see everything  
CREATE POLICY "admin all" ON bookings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin')
  );

-- DSOs see only their cohorts
CREATE POLICY "dso own cohorts" ON cohorts
  FOR SELECT USING (
    dso_id IN (SELECT id FROM dsos WHERE owner_id = auth.uid())
  );
```

**Frontend changes needed:**
- `Login.tsx`: replace navigation buttons with real `supabase.auth.signInWithPassword()`
- `DashboardLayout.tsx`: read role from auth context instead of prop
- Add `AuthContext` provider to `App.tsx`
- Add route guards (redirect to `/login` if no session)

---

### Phase 3 — Admin Panel APIs (Days 6–8)
**Goal: all admin screens use real data**

- [ ] `GET /admin/stats` → replaces `ADMIN_STATS`
- [ ] `GET /admin/leads` with filters (country, procedure, rep, status)
- [ ] `PUT /admin/leads/:id/status`
- [ ] `POST /programs` + `PUT /programs/:id` + `DELETE /programs/:id`
- [ ] `GET /reps` + `POST /reps` (auto-generate code)
- [ ] `GET /commissions` + `PUT /commissions/:id/status`

**Frontend changes needed:**
- Each admin page: replace imported `LEADS`, `CASES`, etc. with `useEffect` + `fetch`
- Add loading states and error handling
- `AdminLeads.tsx`: filter dropdowns become controlled by API query params

---

### Phase 4 — Dentist Portal APIs (Days 9–10)
**Goal: dentist dashboard shows real booking data**

- [ ] `GET /bookings/me` → replaces `DENTIST_PROFILE`
  - Returns booking + program + payment + concierge + materials
- [ ] `GET /materials/booking/:id`
- [ ] `PUT /bookings/:id/checklist/:itemId` → tick visa checklist items
- [ ] `POST /payments/deposit` + `POST /payments/balance`

**Frontend changes needed:**
- `DentistDashboard.tsx`: replace `DENTIST_PROFILE` import with API call
- Add loading skeleton while data fetches

---

### Phase 5 — DSO Portal APIs (Day 11)
**Goal: DSO dashboard shows real cohort data**

- [ ] `GET /dso/profile` → org name, contact, etc.
- [ ] `GET /cohorts/dso/:dsoId` → all cohorts + members
- [ ] `GET /cohorts/:id/report` → PDF download

**Frontend changes needed:**
- `DSODashboard.tsx`: replace `DSO_PROFILE` import with API call

---

### Phase 6 — Case Logs + Refund System (Days 12–13)
**Goal: full case submission and refund flow**

- [ ] `POST /case-logs` → clinic portal submits
- [ ] `GET /case-logs` (admin) + `GET /case-logs?clinic=:id` (clinic)
- [ ] `PUT /case-logs/:id/confirm` → admin confirms
- [ ] `PUT /case-logs/:id/flag` → creates refund record
- [ ] `GET /refunds` + `PUT /refunds/:id/decide`
- [ ] Cron job: `autoFlagRefunds()` runs daily at midnight

**Frontend changes needed:**
- `ClinicPortal.tsx`: replace submit handler with API call
- `AdminCases.tsx`: replace `CASES` with API data
- `AdminRefunds.tsx`: replace `REFUND_FLAGS` with API data

---

### Phase 7 — Certificates + PDF (Day 14)
**Goal: certificates issued after confirmed cases**

- [ ] `POST /certificates` → admin or auto-trigger after case confirm
- [ ] PDF template with: dentist name, program, cases, CE credits, date, instructor
- [ ] Upload PDF to Supabase Storage
- [ ] `GET /certificates/:id/pdf` → stream file
- [ ] `GET /certificates/booking/:id` → dentist gets their cert

**Frontend changes needed:**
- `DentistDashboard.tsx` report tab: show real cert + download button
- `DSODashboard.tsx` completions tab: show per-associate cert download

---

### Phase 8 — Polish & Security (Day 15)
- [ ] Rate limiting on public endpoints (`express-rate-limit`)
- [ ] Input sanitization
- [ ] CORS locked to frontend domain
- [ ] All sensitive routes behind `authenticate` + `requireRole`
- [ ] Error handling middleware (consistent `{ error, code }` shape)
- [ ] Logging (`morgan` or `pino`)
- [ ] Deploy backend to Railway
- [ ] Set production env vars
- [ ] Update frontend API base URL to production

---

## 6. Database Schema Summary

### 16 Tables

| Table | Purpose |
|---|---|
| `users` | All users; mirrors Supabase auth |
| `dsos` | DSO organizations |
| `reps` | Sales/referral reps with codes |
| `destinations` | 5 clinic cities |
| `programs` | Training programs |
| `applications` | Raw form submissions (leads) |
| `dso_consultations` | DSO modal form submissions |
| `bookings` | Confirmed enrollments (post-approval) |
| `concierge_checklist` | Per-booking visa/travel items |
| `materials` | Pre-program PDFs per booking |
| `cohorts` | DSO group bookings |
| `cohort_members` | Links bookings to cohorts |
| `case_logs` | Instructor-submitted case reports |
| `refunds` | Triggered when cases < minimum |
| `commissions` | Rep commission records |
| `certificates` | Issued after confirmed cases |

### Key relationships
```
applications ──→ bookings ──→ case_logs ──→ refunds
                    │                          │
                    ↓                          ↓
              concierge_checklist        certificates
              materials
              cohort_members ──→ cohorts ──→ dsos
```

---

## 7. API Reference

### Public (no auth)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/destinations` | List active destinations |
| GET | `/programs` | List active programs |
| POST | `/applications` | Submit dentist application |
| POST | `/dso-consultations` | Submit DSO consultation request |
| GET | `/reps/:code/track` | Track UTM rep code on landing |

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Sign in, returns JWT |
| POST | `/auth/register` | Admin creates new user |
| GET | `/auth/me` | Current user + role |
| POST | `/auth/logout` | Invalidate session |

### Dentist (role: dentist)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/bookings/me` | Own booking + all sub-data |
| GET | `/materials/booking/:id` | Released materials |
| PUT | `/bookings/:id/checklist/:itemId` | Tick checklist item |
| GET | `/certificates/booking/:id` | Own certificate |
| GET | `/certificates/:id/pdf` | Download PDF |

### DSO (role: dso)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/dso/profile` | Own org profile |
| GET | `/cohorts/dso/:dsoId` | All cohorts + members |
| GET | `/cohorts/:id/report` | Download cohort PDF report |

### Clinic Instructor (role: clinic)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/case-logs` | Submit case report for cohort |
| GET | `/case-logs?clinic=:id` | View submitted logs |

### Admin (role: admin)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/admin/stats` | KPI numbers |
| GET | `/admin/leads` | All applications, filterable |
| PUT | `/admin/leads/:id/status` | Approve / decline / discuss |
| POST | `/bookings` | Create booking after approval |
| PUT | `/bookings/:id/status` | Update booking status |
| POST | `/programs` | Create program |
| PUT | `/programs/:id` | Edit program |
| DELETE | `/programs/:id` | Soft delete |
| GET | `/case-logs` | All case logs |
| PUT | `/case-logs/:id/confirm` | Confirm case count |
| PUT | `/case-logs/:id/flag` | Flag for refund |
| GET | `/refunds` | All refund flags |
| PUT | `/refunds/:id/decide` | Make refund decision |
| GET | `/commissions` | All commissions |
| PUT | `/commissions/:id/status` | Approve / revert / release |
| GET | `/reps` | All reps |
| POST | `/reps` | Create rep + auto-generate code |
| PUT | `/materials/:id/release` | Release material to dentist |
| POST | `/certificates` | Issue certificate |
| GET | `/destinations` | (also public) |
| POST | `/destinations` | Create destination |

---

## 8. Auth & Role System

### Roles
| Role | Who | Access |
|---|---|---|
| `dentist` | Enrolled dentist | Own booking only |
| `dso` | DSO admin contact | Own org cohorts only |
| `admin` | River Dental HQ staff | Everything |
| `clinic` | Partner clinic instructor | Their cohort submissions |

### How login works (replacing current Login.tsx demo buttons)
1. User submits email + password on login form
2. Frontend calls `supabase.auth.signInWithPassword()`
3. Supabase returns JWT session token
4. Frontend stores token (Supabase handles this automatically in localStorage)
5. Frontend calls `GET /auth/me` to get role
6. Router redirects to `/dentist`, `/dso`, `/admin`, or `/clinic` based on role

### Token flow
```
Frontend (Supabase client) → sends Bearer token with every request
Backend (authenticate middleware) → calls supabase.auth.getUser(token)
→ fetches role from users table → attaches to req.user
→ requireRole("admin") middleware checks it
```

---

## 9. Email Notification Map

| Trigger | To | Template |
|---|---|---|
| Application submitted | Applicant | "Application received — 48hr review" |
| Application submitted | Admin | "New lead: [name] — [procedure]" |
| Lead approved | Dentist | "You're approved — next steps + payment link" |
| Booking created | Dentist | "Booking confirmed — portal access" |
| Deposit received | Dentist | "Deposit confirmed — [amount]" |
| Balance due reminder | Dentist | "Balance due in 7 days — [amount]" |
| Material released | Dentist | "New pre-program material available" |
| Case log submitted | Admin | "Instructor submitted case log — [program]" |
| Case confirmed | Dentist | "Case log confirmed — certificate incoming" |
| Refund flagged | Admin | "Refund flag triggered — decision needed by [date]" |
| Refund decision | Dentist | "Refund update — [decision + amount]" |
| Certificate issued | Dentist | "Your certificate is ready — download now" |
| DSO consultation submitted | Admin | "New DSO consultation — [org name]" |
| Commission approved | (future) Rep | "Commission approved — [amount]" |

---

## 10. File Storage Plan

**Supabase Storage buckets:**

| Bucket | Contents | Access |
|---|---|---|
| `materials` | Pre-program PDFs | Private — signed URLs per dentist |
| `certificates` | Generated PDF certificates | Private — signed URLs |
| `dso-reports` | Cohort PDF reports | Private — signed URLs per DSO |

**Certificate PDF contents:**
- River Dental logo
- Dentist full name
- Program title + destination
- Dates attended
- Instructor name
- Cases completed (by type)
- CE credits earned
- Unique certificate number
- Signatures block

---

## 11. Business Logic Rules

### Refund Trigger Rule
```
IF case_log.actual_cases < case_log.expected_cases
AND case_log.status = 'admin_confirmed'
→ auto-create refund record
→ set decision_deadline = today + 7 days
→ set payout_deadline = today + 21 days
→ set related commission status = 'held_refund_review'
→ email admin
```

### Commission Rule
```
Commission is created when: booking is created + rep_code is present on application
Commission amount = booking.total_price × rep.commission_rate
Commission is held when: refund is triggered
Commission is released when: refund decision = 'none' OR admin manually releases
```

### Rep Code Auto-Generation
```
Format: [INITIALS]-[YEAR]
Example: "Jane Smith" → "JS-2026"
If code already exists, append number: "JS-2026-2"
```

### Case Minimum Guarantee
```
booking.minimum_cases = program.case_minimum (snapshot at booking time)
booking.expected_cases = typically minimum_cases + 2 (buffer)
If actual < minimum → refund eligible
If actual >= minimum but < expected → no refund, noted only
```

### Material Release Logic
```
Admin manually releases each material OR
Set a release_date per material and a cron job releases at that date
(e.g., release "Post-Op Care" 3 days before program start)
```

---

## 12. Frontend → Backend Migration Checklist

For each page that currently uses `mockData.ts`, here's exactly what to change:

### Apply.tsx
- **Remove:** `import` nothing from mockData (already clean)
- **Change:** `handleSubmit` function → `await fetch('/api/applications', { method: 'POST', body: JSON.stringify(form) })`
- **Add:** loading state on submit button, error handling

### DentistDashboard.tsx
- **Remove:** `import { DENTIST_PROFILE } from "../../data/mockData"`
- **Add:** `const [profile, setProfile] = useState(null)` + `useEffect` calling `GET /bookings/me`
- **Change:** replace `const d = DENTIST_PROFILE` with `const d = profile`

### DSODashboard.tsx
- **Remove:** `import { DSO_PROFILE } from "../../data/mockData"`
- **Add:** fetch `GET /dso/profile` + `GET /cohorts/dso/:id`
- **Change:** replace `const dso = DSO_PROFILE`

### AdminOverview.tsx
- **Remove:** `import { ADMIN_STATS, LEADS, CASES, REFUND_FLAGS, COMMISSIONS }`
- **Add:** single fetch `GET /admin/stats` for KPIs
- **Add:** separate fetch for recent leads `GET /admin/leads?limit=4`

### AdminLeads.tsx
- **Remove:** `import { LEADS }`
- **Add:** fetch `GET /admin/leads` with query params matching current filter state
- **Add:** debounced search input triggering re-fetch

### AdminPrograms.tsx
- **Remove:** `import { PROGRAMS }`
- **Add:** fetch `GET /programs`, POST/PUT/DELETE wired to buttons

### AdminCases.tsx
- **Remove:** `import { CASES }`
- **Add:** fetch `GET /case-logs`
- **Change:** confirm button calls `PUT /case-logs/:id/confirm`

### AdminRefunds.tsx
- **Remove:** `import { REFUND_FLAGS }`
- **Add:** fetch `GET /refunds`
- **Change:** decision buttons call `PUT /refunds/:id/decide`

### AdminCommissions.tsx + AdminReps.tsx
- **Remove:** `import { COMMISSIONS, REPS }`
- **Add:** respective GET endpoints

### ClinicPortal.tsx
- **Remove:** `import { CLINIC_SUBMISSION }`
- **Add:** fetch `GET /case-logs?clinic=:clinicId` to load current cohort
- **Change:** submit calls `POST /case-logs`

### Login.tsx
- **Remove:** navigate-on-click role buttons
- **Add:** email/password form + `supabase.auth.signInWithPassword()`
- **Add:** redirect based on role from `GET /auth/me`

### Home.tsx + Destinations.tsx
- **Remove:** `import { DESTINATIONS }`
- **Add:** fetch `GET /destinations`

### DashboardLayout.tsx
- **Remove:** hardcoded `ROLE_NAMES` record
- **Add:** read name from auth context
- **Change:** role passed as prop becomes read from auth context

---

## 13. Environment Variables

### Backend (.env)
```
PORT=3001
CLIENT_URL=http://localhost:5173

SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...   # service role key (never expose to client)

RESEND_API_KEY=re_xxxx
ADMIN_EMAIL=admin@riverdental.com
FROM_EMAIL=no-reply@riverdental.com
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...   # anon/public key only
```

> ⚠️ Never put `SUPABASE_SERVICE_KEY` in the frontend. Only the anon key goes client-side.
