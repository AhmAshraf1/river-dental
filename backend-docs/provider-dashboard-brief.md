# Provider dashboard — developer brief

**Product:** River Dental Education platform
**Component:** Training provider dashboard (post-login)
**Audience:** Backend and frontend developers

## 1. Context

River Dental Education is a two-sided marketplace connecting dental training providers (solo dentist-run centers and university/institutional programs) with dentists in the US, Canada, and Europe seeking clinical training. This brief covers the provider-facing dashboard that sits on top of the core matching workflow described below.

## 2. End-to-end flow the dashboard must support

1. A dentist (applicant) submits an application/request on the platform.
2. The application goes to the **admin portal** for review.
3. Admin routes the request to relevant providers, matched by **specialty** and **country**.
4. The request appears in the matched provider's dashboard as a **new request**.
5. The provider submits a **proposal** in response (pricing, dates, terms).
6. The proposal goes back to the **admin portal** for review.
7. Admin approves and sends the proposal on to the applicant.
8. If accepted, the request becomes an **active project**; if declined/expired/withdrawn at any stage, it moves to **history** with a reason.

Admin is a gate on both legs (request → provider, proposal → applicant). The dashboard must reflect where a given request currently sits in that pipeline — provider should never be left guessing whether something is stuck with admin, with the applicant, or waiting on their own action.

## 3. Dashboard sections (frontend scope)

### 3.1 Header
- Provider name, specialty, country, verification badge.

### 3.2 Summary metrics
- New requests (awaiting provider proposal)
- Active projects (accepted, in progress)
- Proposal acceptance rate
- Total earned (lifetime)

### 3.3 New requests
- List of requests routed by admin, filtered to this provider's specialty/country.
- Each row: applicant identity (see open question in §7), specialty, format/duration, date submitted.
- Action: "Submit proposal" → opens proposal form (pricing, proposed dates, terms, notes).

### 3.4 Active projects
- Table of accepted work in progress.
- Stage column must distinguish at minimum:
  - Proposal submitted, awaiting admin review
  - Proposal sent to applicant, awaiting applicant decision
  - Confirmed
- Start date, value.

### 3.5 History
- Combined list of completed and cancelled/declined/expired requests.
- Outcome column (Completed / Cancelled / Declined / Expired).
- Reason column, populated for any non-completed outcome (e.g. "Applicant rescheduled," "Admin rejected proposal," "Provider withdrew").
- Value (where applicable).

### 3.6 Earnings over time
- Trend view (e.g. monthly bar/line) of confirmed earnings.
- Deeper ledger/breakdown can live one level deeper (separate payouts page), not required on the main view.

### 3.7 Profile status
- Checklist of verification/onboarding items (credentials, facility approval, payout details, etc.) with clear complete/incomplete state.

### 3.8 Support
- Persistent, always-visible contact block with a support email (mailto link at minimum; consider a ticket form later).

## 4. Data model (backend scope — proposed entities)

- **Provider**: id, name, type (solo/institution), specialty(ies), country, verification_status, profile_completion fields, payout_details_status.
- **Request** (from applicant): id, applicant_id, specialty, country, format/duration, submitted_at, admin_review_status, routed_provider_ids[].
- **Proposal** (from provider): id, request_id, provider_id, pricing, proposed_dates, terms, submitted_at, admin_review_status, sent_to_applicant_at.
- **Project**: id, proposal_id, provider_id, applicant_id, status (awaiting_admin / awaiting_applicant / confirmed / completed / cancelled / declined / expired), start_date, value, cancellation_reason (nullable).
- **Earnings ledger**: provider_id, project_id, amount, period, paid_status.
- **Support contact**: static config (email), no DB entity needed initially.

Status transitions should be modeled as an explicit state machine per Request/Proposal/Project rather than free-text status strings, so the dashboard queries can reliably bucket items into "new requests," "active projects," and "history."

## 5. API surface (backend scope — indicative)

- `GET /providers/me` — profile, verification, completion status
- `GET /providers/me/requests?status=new` — routed requests awaiting proposal
- `POST /requests/{id}/proposals` — submit a proposal
- `GET /providers/me/projects?status=active` — active projects with stage
- `GET /providers/me/history` — completed/cancelled with reasons
- `GET /providers/me/earnings?range=6m` — earnings time series
- `GET /providers/me/metrics` — summary numbers for the top cards

All endpoints should be scoped to the authenticated provider; no cross-provider data exposure. Admin actions (routing requests, approving proposals) live in the admin portal's own endpoints but must emit the state changes these read endpoints depend on.

## 6. Notifications (cross-cutting)

Provider should be notified (email at minimum) when:
- A new request is routed to them.
- Admin approves/rejects their proposal.
- A project is cancelled, with the reason included.

## 7. Open questions for product before/during build

- **Identity masking:** should the applicant's name be visible to the provider while a proposal is still pending admin review, or only after admin approves the match?
- **Multi-seat institutions:** do institutional providers need multiple staff logins under one provider account (e.g. several instructors), or is one login per provider sufficient for now?
- **Proposal editing:** can a provider revise a proposal that's stuck at admin review, or must they withdraw and resubmit?
- **Payout cadence:** how earnings map to actual payout events (needed to design the earnings/ledger split accurately).

## 8. Suggested build order

1. Data model + state machine for Request/Proposal/Project.
2. Admin-side routing and approval actions (dependency for everything else).
3. Provider API endpoints (§5).
4. Frontend: New requests + Submit proposal flow.
5. Frontend: Active projects + History.
6. Frontend: Metrics, earnings trend, profile status, support block.
7. Notifications.
