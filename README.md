# RIVER Dental Education Platform

A full-stack clinical education management platform for dentists, DSOs, clinic instructors, and administrators. Handles the full lifecycle from program application → booking → case submission → certificate issuance.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Roles & Portals](#roles--portals)
- [Features](#features)
- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Database Schema (Overview)](#database-schema-overview)
- [Deployment](#deployment)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4 |
| UI Components | Radix UI primitives, shadcn/ui, Lucide icons |
| Animations | Motion (Framer Motion) |
| Backend | Express 5, TypeScript, Node.js |
| Database & Auth | Supabase (PostgreSQL + Auth) |
| Email | Resend |
| PDF Generation | pdf-lib |
| Hosting (FE) | Netlify |
| Hosting (BE) | Railway |

---

## Project Structure

```
/
├── client/                         # React frontend (Vite)
│   └── src/
│       ├── app/
│       │   ├── components/
│       │   │   └── layout/
│       │   │       ├── PublicLayout.tsx     # Navbar + footer wrapper
│       │   │       └── DashboardLayout.tsx  # Sidebar layout (all portals)
│       │   ├── pages/
│       │   │   ├── public/          # Home, ForDentists, ForDSOs, Apply, etc.
│       │   │   ├── auth/            # Login, SignUp
│       │   │   ├── dentist/         # DentistDashboard
│       │   │   ├── dso/             # DSODashboard
│       │   │   ├── admin/           # AdminOverview, Leads, Programs, Cases, etc.
│       │   │   └── clinic/          # ClinicPortal (case submission)
│       │   └── data/
│       │       └── mockData.ts      # Seed/mock data for UI dev
│       ├── components/
│       │   ├── ui/                  # shadcn/ui component library
│       │   ├── suppliers/           # Supplier page sections
│       │   └── figma/               # ImageWithFallback, etc.
│       ├── context/
│       │   └── AuthContext.tsx      # Auth state, login/logout
│       ├── lib/
│       │   └── supabase.ts          # Supabase browser client
│       └── routes.ts                # React Router v7 route config
│
└── server/                         # Express backend (Railway)
    └── src/
        ├── index.ts                 # App entry — CORS, middleware, routes
        ├── routes/
        │   ├── auth.ts              # /auth — login, signup, /me
        │   ├── applications.ts      # /applications — public apply form
        │   ├── bookings.ts          # /bookings — dentist dashboard data
        │   ├── caseLogs.ts          # /case-logs — clinic submission + admin confirm/flag
        │   ├── certificates.ts      # /certificates — issue, fetch, PDF redirect
        │   ├── admin.ts             # /admin — stats, leads, programs, reps, commissions
        │   ├── dso.ts               # /dso — DSO profile + cohorts
        │   ├── refunds.ts           # /refunds — refund decisions
        │   ├── contact.ts           # /contact — contact form
        │   ├── dsoConsultations.ts  # /dso-consultations
        │   ├── destinations.ts      # /destinations
        │   ├── programs.ts          # /programs
        │   └── health.ts            # /health — DB ping
        ├── middleware/
        │   ├── auth.ts              # JWT verification via Supabase
        │   ├── requireRole.ts       # Role-based route guard
        │   ├── sanitize.ts          # XSS sanitization (xss library)
        │   ├── rateLimiter.ts       # publicLimiter / authLimiter / apiLimiter
        │   └── errorHandler.ts      # Central error handler
        └── lib/
            ├── supabase.ts          # Supabase service-role client
            ├── email.ts             # Resend email + templates
            ├── pdf.ts               # Certificate PDF generator (pdf-lib)
            ├── issueCertificate.ts  # Certificate issuance orchestration
            └── certNumber.ts        # Cert ID formatter
```

---

## Roles & Portals

| Role | Portal Route | Access |
|---|---|---|
| `dentist` | `/dentist` | Program details, payment, concierge, materials, certificate |
| `dso` | `/dso` | Cohort tracking, associate completions, reports |
| `admin` | `/admin` | Full platform management |
| `clinic` | `/clinic` | Case log submission for cohort |

Role assignment is stored in the `users` table and read at login via `/auth/me`.

---

## Features

### Public
- **Homepage** — Pillars, destinations carousel, testimonials, CTA
- **For Dentists** — Benefits, experience levels, application process
- **For DSOs** — Cohort enrollment, dashboard preview, consultation modal
- **Destinations** — Per-destination program detail pages
- **Apply Form** — 5-step multi-part application (validates + posts to `/applications`)
- **DSO Consultation Modal** — 4-step form posting to `/dso-consultations`
- **Contact Modal** — Posts to `/contact`

### Dentist Portal
- **Overview** — Program details, countdown, checklist progress
- **Clinical Commitment** — Case types, minimum guarantees, disclaimer
- **Payment** — Total / deposit / remaining, payment timeline
- **Concierge** — Visa checklist, accommodation, transfers, WhatsApp line
- **Materials** — Pre-program PDF downloads (released progressively)
- **My Report** — Post-program CE certificate download (PDF signed URL)

### DSO Portal
- **Overview** — All cohorts with associate status summary
- **Cohorts** — Per-cohort detail with associate tracking
- **Completions** — Table of certified associates with certificate PDF links
- **Reports** — Downloadable org/cohort/individual PDF reports

### Admin Portal
- **Dashboard** — KPI cards, lead/enrollment chart, recent applications, open refunds, pending commissions
- **Leads** — Filterable application table with detail panel, status updates
- **Programs** — Create/edit/soft-delete programs via Program Builder form
- **Case Tracking** — Case log review; confirm count or flag for refund
- **Refund System** — Process refund decisions (full / partial / none) with 7-day timer
- **Commissions** — Approve/hold/release rep commissions
- **Rep Tracking** — Generate referral codes, view UTM links, track leads/conversions/earnings

### Clinic Portal
- **Case Submission** — Submit actual case counts per participant + instructor digital signature; auto-flags below minimum

### Certificate System
- Auto-triggered when admin confirms a case log
- Generates a branded A4 landscape PDF (pdf-lib) with dentist name, program, instructor, cases, CE credits
- Uploaded to Supabase Storage bucket `certificates`
- Served via 60-second signed URL redirect at `GET /certificates/:id/pdf`

### Auth Flow
- Sign up via `/signup` → `supabase.auth.admin.createUser` → users table update → welcome email
- Login via `/login` → Supabase `signInWithPassword` → session token stored client-side
- Protected routes use `authenticate` middleware (Bearer token) + `requireRole` guard
- `AuthContext` maintains session across page refreshes via `supabase.auth.onAuthStateChange`

---

## Getting Started

### Prerequisites
- Node.js 18+
- A Supabase project with the required tables (see schema section)
- A Resend account and verified sender domain

### 1. Clone & Install

```bash
# Frontend
npm install

# Backend
cd server
npm install
```

### 2. Configure Environment
Copy the env examples above into `.env` (client root) and `server/.env`.

### 3. Run Development Servers

```bash
# Frontend (port 5173)
npm run dev

# Backend (port 3001)
cd server
npm run dev
```

The frontend proxies API calls to `VITE_API_URL`. Both servers must be running locally.

### 4. Build for Production

```bash
# Frontend
npm run build          # outputs to /dist

# Backend
cd server
npm run build          # outputs to /dist, entry: dist/index.js
```

---

## API Reference

All protected routes require: `Authorization: Bearer <supabase_access_token>`

### Auth
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/auth/signup` | Public | Register dentist or DSO |
| POST | `/auth/login` | Public | Sign in, returns JWT + user |
| GET | `/auth/me` | Any role | Fetch current user profile |
| POST | `/auth/logout` | Any role | Client-side token clear |
| POST | `/auth/register` | Admin | Create any role account |

### Public
| Method | Route | Description |
|---|---|---|
| GET | `/health` | DB connectivity check |
| GET | `/destinations` | Active destinations list |
| GET | `/programs` | Active programs with destination join |
| GET | `/programs/:id` | Single program detail |
| POST | `/applications` | Submit training application |
| POST | `/dso-consultations` | Submit DSO consultation request |
| POST | `/contact` | Submit contact message |

### Dentist
| Method | Route | Description |
|---|---|---|
| GET | `/bookings/me` | Full dashboard payload |
| GET | `/bookings/me/materials` | Released materials for booking |
| PUT | `/bookings/:id/checklist/:itemId` | Mark checklist item done |
| GET | `/bookings/:id/certificate` | Get certificate for booking |
| GET | `/certificates/booking/:bookingId` | Certificate detail |
| GET | `/certificates/:id/pdf` | Redirect to signed PDF URL |

### Admin
| Method | Route | Description |
|---|---|---|
| GET | `/admin/stats` | KPI summary |
| GET | `/admin/leads` | Applications (filterable) |
| PUT | `/admin/leads/:id/status` | Update application status |
| POST | `/admin/programs` | Create program |
| PUT | `/admin/programs/:id` | Update program |
| DELETE | `/admin/programs/:id` | Soft-delete program |
| GET | `/admin/reps` | All reps |
| POST | `/admin/reps` | Create rep + auto-generate code |
| GET | `/admin/commissions` | All commissions |
| PUT | `/admin/commissions/:id/status` | Update commission status |

### Case Logs & Certificates
| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/case-logs` | Clinic | Submit case log |
| GET | `/case-logs` | Admin / Clinic | List case logs |
| PUT | `/case-logs/:id/confirm` | Admin | Confirm → auto-issue certificate |
| PUT | `/case-logs/:id/flag` | Admin | Flag for refund + create refund record |
| GET | `/refunds` | Admin | List refunds |
| PUT | `/refunds/:id/decide` | Admin | Make refund decision |
| POST | `/certificates` | Admin | Manually trigger certificate issuance |

### DSO
| Method | Route | Description |
|---|---|---|
| GET | `/dso/profile` | DSO org profile |
| GET | `/dso/cohorts` | All cohorts with members |
| GET | `/dso/cohorts/:id` | Single cohort detail |

---

## Database Schema (Overview)

| Table | Purpose |
|---|---|
| `users` | Auth mirror + role, name, username, country |
| `applications` | Public apply form submissions |
| `programs` | Training programs (soft-deletable) |
| `destinations` | Training locations |
| `bookings` | Confirmed enrollments with snapshot fields |
| `concierge_checklist` | Per-booking visa/travel task list |
| `materials` | Pre-program PDF files per booking |
| `case_logs` | Instructor-submitted case counts |
| `certificates` | Issued CE certificates + pdf_url |
| `refunds` | Refund records triggered by case shortfall |
| `commissions` | Rep commission records per booking |
| `reps` | Referral representatives |
| `dsos` | DSO organisation profiles |
| `cohorts` | DSO training cohorts |
| `cohort_members` | Associates within a cohort |
| `dso_consultations` | DSO consultation form submissions |
| `contact_messages` | Contact form submissions |

> **Certificates storage**: PDFs are stored in the `certificates` Supabase Storage bucket. The `pdf_url` column stores the storage path (`{cert_uuid}.pdf`). Download links are generated as 60-second signed URLs.

---

## Deployment

### Frontend — Netlify

Configured via `netlify.toml`:
- **Build command**: `npm install --legacy-peer-deps && npm run build`
- **Publish dir**: `dist`
- **SPA redirect**: All routes → `/index.html` (200)

Set `VITE_API_URL` and `VITE_SUPABASE_*` in Netlify environment variables.

### Backend — Railway

Configured via `railway.toml`:
- **Build**: `npm install && npm run build`
- **Start**: `npm start` (runs `dist/index.js`)
- **Health check**: `GET /health`
- **Restart policy**: On failure, max 3 retries

Set all `server/.env` variables in Railway environment settings.

> **CORS**: The server only accepts requests from `CLIENT_URL`. Update this when changing frontend domain.

---

## Rate Limiting

| Limiter | Routes | Window | Max Requests |
|---|---|---|---|
| `publicLimiter` | `/applications`, `/dso-consultations`, `/contact`, `/destinations`, `/programs`, `/health` | 15 min | 50 |
| `authLimiter` | `/auth/*` | 15 min | 10 |
| `apiLimiter` | `/admin/*` | 1 min | 200 |

---

## Key Business Rules

- **Case minimum guarantee**: If `actual_cases < minimum_cases` on a booking, admin can flag the case log. This auto-creates a refund record and holds any associated commission.
- **Refund timeline**: 7-day decision deadline, 14-day payout deadline from flag date.
- **Certificate auto-issuance**: Triggered automatically when an admin confirms a case log. Manual trigger also available at `POST /certificates`.
- **Commission hold**: Any commission tied to a booking is set to `held_refund_review` when flagged. Released back to `approved` if the refund decision is "none".
- **Rep codes**: Auto-generated as `INITIALS-YEAR` (e.g. `JS-2026`). Collisions handled by appending an incrementing suffix.
