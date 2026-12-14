> **Superseded (Dec 2026):** the `clinic` role/portal was removed; case logs are recorded by admin. Read role/route tables below with that in mind.

# Phase 6 — Case Logs + Refund System

## Goal
Build the full case submission and refund flow. Clinic instructors submit case logs, admins confirm or flag them, and refunds are auto-created when actual cases fall below the minimum. All endpoints replace `CASES`, `REFUND_FLAGS`, and `CLINIC_SUBMISSION` from `mockData.ts`.

---

## New files to create

```
server/src/routes/
└── caseLogs.ts
└── refunds.ts
```

---

## BACKEND

---

## Step 1 — Verify schema columns

Run in **Supabase SQL Editor**:

```sql
-- Verify case_logs
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'case_logs'
ORDER BY column_name;

-- Verify refunds
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'refunds'
ORDER BY column_name;
```

Expected from schema:

**case_logs:** `id`, `booking_id`, `user_id`, `program_title`, `destination`, `instructor`, `expected_cases`, `actual_cases`, `case_types`, `notes`, `submitted_at`, `status` (case_status enum), `confirmed_at`, `refund_flag`, `refund_deadline`, `payout_deadline`, `created_at`

**refunds:** `id`, `case_log_id`, `booking_id`, `user_id`, `dentist_name`, `program`, `paid_amount`, `expected_cases`, `actual_cases`, `flag_date`, `decision_deadline`, `payout_deadline`, `status` (refund_status enum), `decision`, `resolution_note`, `refund_amount`, `notes`, `resolved_at`, `created_at`

---

## Step 2 — Seed test data

First get the required IDs:

```sql
-- Get clinic user id
SELECT id FROM users WHERE email = 'clinic@riverdental.com';

-- Get dentist user id
SELECT id FROM users WHERE email = 'dentist@riverdental.com';

-- Get the dentist's booking id
SELECT id FROM bookings 
WHERE user_id = (SELECT id FROM users WHERE email = 'dentist@riverdental.com')
LIMIT 1;
```

Then seed case logs:

```sql
-- Seed case log 1: confirmed, no refund (replace user_id and booking_id)
INSERT INTO case_logs (
  booking_id, user_id,
  program_title, destination, instructor,
  expected_cases, actual_cases,
  case_types, notes,
  submitted_at, status, confirmed_at,
  refund_flag
) VALUES (
  '<booking-id>',
  '<dentist-user-id>',
  'Full Arch Rehabilitation',
  'Monterrey, Mexico',
  'Dr. Ricardo Salinas',
  4, 6,
  ARRAY['All-on-4', 'All-on-6', 'Sinus Lift'],
  'Exceeded minimum. Excellent performance.',
  NOW() - INTERVAL '5 days',
  'admin_confirmed',
  NOW() - INTERVAL '3 days',
  false
) RETURNING id;

-- Seed case log 2: submitted, awaiting admin confirmation
INSERT INTO case_logs (
  booking_id, user_id,
  program_title, destination, instructor,
  expected_cases, actual_cases,
  case_types, notes,
  submitted_at, status,
  refund_flag
) VALUES (
  '<booking-id>',
  '<dentist-user-id>',
  'Implant Placement Intensive',
  'Medellín, Colombia',
  'Dr. Valentina Restrepo',
  6, 5,
  ARRAY['Single Implant', 'Bone Graft'],
  'One case cancelled by patient on day 3. Under minimum.',
  NOW() - INTERVAL '2 days',
  'instructor_submitted',
  false
) RETURNING id;

-- Seed case log 3: awaiting submission
INSERT INTO case_logs (
  booking_id, user_id,
  program_title, destination, instructor,
  expected_cases,
  status, refund_flag
) VALUES (
  '<booking-id>',
  '<dentist-user-id>',
  'Periodontal Surgery Certification',
  'San José, Costa Rica',
  'Dr. Andrés Morales',
  8,
  'awaiting_submission',
  false
);
```

Then seed a refund for the under-minimum case log:

```sql
-- Seed a refund record (replace ids with real values)
INSERT INTO refunds (
  case_log_id, booking_id, user_id,
  dentist_name, program,
  paid_amount, expected_cases, actual_cases,
  flag_date, decision_deadline, payout_deadline,
  status, notes
) VALUES (
  '<case-log-2-id>',
  '<booking-id>',
  '<dentist-user-id>',
  'Dr. Michael Torres',
  'Implant Placement Intensive',
  4200, 6, 5,
  CURRENT_DATE,
  CURRENT_DATE + INTERVAL '7 days',
  CURRENT_DATE + INTERVAL '21 days',
  'decision_pending',
  'One case shortfall. Patient cancelled day 3. Partial refund recommended.'
);
```

---

## Step 3 — src/routes/caseLogs.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const caseLogsRouter = Router();

caseLogsRouter.use(authenticate as any);

// ─────────────────────────────────────────────
// POST /case-logs
// Clinic instructor submits a case log
// ─────────────────────────────────────────────
const CaseLogSchema = z.object({
  booking_id:      z.string().uuid(),
  program_title:   z.string().min(1),
  destination:     z.string().min(1),
  instructor:      z.string().min(1),
  expected_cases:  z.number().int().positive(),
  actual_cases:    z.number().int().min(0),
  case_types:      z.array(z.string()).optional(),
  notes:           z.string().optional(),
});

caseLogsRouter.post("/", requireRole("clinic") as any, async (req: AuthRequest, res) => {
  const parsed = CaseLogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  // Verify the booking exists
  const { data: booking } = await supabase
    .from("bookings")
    .select("id, user_id, minimum_cases, total_price")
    .eq("id", parsed.data.booking_id)
    .single();

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  const { data, error } = await supabase
    .from("case_logs")
    .insert({
      ...parsed.data,
      user_id:      booking.user_id,
      submitted_at: new Date().toISOString(),
      status:       "instructor_submitted",
      refund_flag:  false,
    })
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(201).json(data);
});

// ─────────────────────────────────────────────
// GET /case-logs
// Admin: all case logs
// Clinic: only logs for their submissions (query param ?clinic=userId)
// ─────────────────────────────────────────────
caseLogsRouter.get("/", requireRole("admin", "clinic") as any, async (req: AuthRequest, res) => {
  const { clinic, status } = req.query;

  let query = supabase
    .from("case_logs")
    .select(`
      *,
      users ( first_name, last_name, email )
    `)
    .order("created_at", { ascending: false });

  // Clinic users can only see their own submissions
  if (req.user!.role === "clinic" || clinic) {
    const filterUserId = clinic ?? req.user!.id;
    query = query.eq("user_id", filterUserId);
  }

  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // Shape to match AdminCases.tsx / ClinicPortal.tsx
  const shaped = (data ?? []).map(log => {
    const user = Array.isArray(log.users) ? log.users[0] : log.users;
    return {
      id:             log.id,
      booking_id:     log.booking_id,
      dentist:        `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim(),
      program:        log.program_title,
      destination:    log.destination,
      instructor:     log.instructor,
      expectedCases:  log.expected_cases,
      actualCases:    log.actual_cases,
      caseTypes:      log.case_types ?? [],
      notes:          log.notes,
      submittedAt:    log.submitted_at,
      status:         log.status,
      confirmedAt:    log.confirmed_at,
      refundFlag:     log.refund_flag,
      refundDeadline: log.refund_deadline,
      payoutDeadline: log.payout_deadline,
    };
  });

  res.json(shaped);
});

// ─────────────────────────────────────────────
// PUT /case-logs/:id/confirm
// Admin confirms a submitted case log
// ─────────────────────────────────────────────
caseLogsRouter.put("/:id/confirm", requireRole("admin") as any, async (req: AuthRequest, res) => {
  const { data: log } = await supabase
    .from("case_logs")
    .select("id, status, booking_id, user_id, actual_cases, expected_cases, program_title")
    .eq("id", req.params.id)
    .single();

  if (!log) {
    res.status(404).json({ error: "Case log not found" });
    return;
  }

  if (log.status === "admin_confirmed") {
    res.status(409).json({ error: "Case log is already confirmed" });
    return;
  }

  const { data, error } = await supabase
    .from("case_logs")
    .update({
      status:       "admin_confirmed",
      confirmed_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// PUT /case-logs/:id/flag
// Admin flags a case log for refund
// Triggers: creates refund record + updates case log status
// Business rule: actual_cases < minimum_cases on booking
// ─────────────────────────────────────────────
const FlagSchema = z.object({
  notes: z.string().optional(),
});

caseLogsRouter.put("/:id/flag", requireRole("admin") as any, async (req: AuthRequest, res) => {
  const parsed = FlagSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  // Get case log + booking data for refund record
  const { data: log } = await supabase
    .from("case_logs")
    .select(`
      id, status, booking_id, user_id,
      actual_cases, expected_cases, program_title,
      bookings ( total_price, minimum_cases, user_id )
    `)
    .eq("id", req.params.id)
    .single();

  if (!log) {
    res.status(404).json({ error: "Case log not found" });
    return;
  }

  if (log.status === "refund_flagged") {
    res.status(409).json({ error: "Case log is already flagged for refund" });
    return;
  }

  // Get dentist name for refund record
  const booking: any = Array.isArray(log.bookings) ? log.bookings[0] : log.bookings;

  const { data: dentistUser } = await supabase
    .from("users")
    .select("first_name, last_name")
    .eq("id", log.user_id)
    .single();

  const dentistName = `${dentistUser?.first_name ?? ""} ${dentistUser?.last_name ?? ""}`.trim();
  const today       = new Date();
  const deadline7   = new Date(today); deadline7.setDate(today.getDate() + 7);
  const deadline21  = new Date(today); deadline21.setDate(today.getDate() + 21);

  // 1. Update case log status to refund_flagged
  const { data: updatedLog, error: logError } = await supabase
    .from("case_logs")
    .update({
      status:          "refund_flagged",
      refund_flag:     true,
      refund_deadline: deadline7.toISOString().split("T")[0],
      payout_deadline: deadline21.toISOString().split("T")[0],
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (logError) {
    res.status(500).json({ error: logError.message });
    return;
  }

  // 2. Auto-create refund record (business logic from plan)
  const { data: refund, error: refundError } = await supabase
    .from("refunds")
    .insert({
      case_log_id:       log.id,
      booking_id:        log.booking_id,
      user_id:           log.user_id,
      dentist_name:      dentistName,
      program:           log.program_title,
      paid_amount:       booking?.total_price ?? null,
      expected_cases:    log.expected_cases,
      actual_cases:      log.actual_cases,
      flag_date:         today.toISOString().split("T")[0],
      decision_deadline: deadline7.toISOString().split("T")[0],
      payout_deadline:   deadline21.toISOString().split("T")[0],
      status:            "decision_pending",
      notes:             parsed.data.notes ?? null,
    })
    .select()
    .single();

  if (refundError) {
    res.status(500).json({ error: refundError.message });
    return;
  }

  // 3. Hold any commission tied to this booking
  await supabase
    .from("commissions")
    .update({ status: "held_refund_review" })
    .eq("booking_id", log.booking_id);

  res.json({
    caseLog: updatedLog,
    refund,
  });
});
```

---

## Step 4 — src/routes/refunds.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const refundsRouter = Router();

refundsRouter.use(authenticate as any);
refundsRouter.use(requireRole("admin") as any);

// ─────────────────────────────────────────────
// GET /refunds
// Returns all refund flags, optionally filtered by status
// ─────────────────────────────────────────────
refundsRouter.get("/", async (req, res) => {
  const { status } = req.query;

  let query = supabase
    .from("refunds")
    .select("*")
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // Shape to match AdminRefunds.tsx / REFUND_FLAGS mockData
  const shaped = (data ?? []).map(r => ({
    id:               r.id,
    dentist:          r.dentist_name,
    program:          r.program,
    paidAmount:       r.paid_amount,
    expectedCases:    r.expected_cases,
    actualCases:      r.actual_cases,
    flagDate:         r.flag_date,
    decisionDeadline: r.decision_deadline,
    payoutDeadline:   r.payout_deadline,
    status:           r.status,
    decision:         r.decision,
    resolution:       r.resolution_note,
    refundAmount:     r.refund_amount,
    notes:            r.notes,
    resolvedAt:       r.resolved_at,
  }));

  res.json(shaped);
});

// ─────────────────────────────────────────────
// PUT /refunds/:id/decide
// Admin makes a refund decision
// refund_status enum: decision_pending | resolved_full |
//                     resolved_partial | resolved_no_refund
// ─────────────────────────────────────────────
const RefundDecisionSchema = z.object({
  decision:        z.enum(["full", "partial", "none"]),
  refund_amount:   z.number().min(0).optional(),
  resolution_note: z.string().optional(),
});

refundsRouter.put("/:id/decide", async (req, res) => {
  const parsed = RefundDecisionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("refunds")
    .select("id, status, booking_id")
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Refund not found" });
    return;
  }

  if (existing.status !== "decision_pending") {
    res.status(409).json({ error: "Refund has already been resolved" });
    return;
  }

  // Map decision string to refund_status enum value
  const statusMap: Record<string, string> = {
    full:    "resolved_full",
    partial: "resolved_partial",
    none:    "resolved_no_refund",
  };

  const { data, error } = await supabase
    .from("refunds")
    .update({
      decision:        parsed.data.decision,
      refund_amount:   parsed.data.refund_amount ?? null,
      resolution_note: parsed.data.resolution_note ?? null,
      status:          statusMap[parsed.data.decision],
      resolved_at:     new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // If no refund — release held commission back to approved
  if (parsed.data.decision === "none" && existing.booking_id) {
    await supabase
      .from("commissions")
      .update({ status: "approved" })
      .eq("booking_id", existing.booking_id)
      .eq("status", "held_refund_review");
  }

  res.json(data);
});
```

---

## Step 5 — Register both routes in src/index.ts

```typescript
// Add imports
import { caseLogsRouter } from "./routes/caseLogs";
import { refundsRouter }  from "./routes/refunds";

// Add routes (before 404 fallback)
app.use("/case-logs", caseLogsRouter);
app.use("/refunds",   refundsRouter);
```

Startup log additions:
```typescript
console.log(`   Case Logs:    http://localhost:${PORT}/case-logs`);
console.log(`   Refunds:      http://localhost:${PORT}/refunds`);
```

---

## ✅ Phase 6 Test Checklist

### Setup — ensure all tokens are ready

```
POST http://localhost:3001/auth/login
{ "email": "admin@riverdental.com",  "password": "RiverAdmin2026!" }
→ save as {{admin_token}}

POST http://localhost:3001/auth/login
{ "email": "clinic@riverdental.com", "password": "RiverClinic2026!" }
→ save as {{clinic_token}}

POST http://localhost:3001/auth/login
{ "email": "dentist@riverdental.com", "password": "RiverDentist2026!" }
→ save as {{dentist_token}}
```

---

### POST /case-logs

> First get a real booking ID:
> `GET http://localhost:3001/bookings/me` with `{{dentist_token}}`
> — or query Supabase directly.
> Note: the booking belongs to the dentist user, not the clinic user.
> The clinic submits on behalf of that booking.

**Test 1 — Valid submission**
```
POST http://localhost:3001/case-logs
Authorization: Bearer {{clinic_token}}
Content-Type: application/json

{
  "booking_id":     "<real-booking-id>",
  "program_title":  "Implant Placement Intensive",
  "destination":    "Medellín, Colombia",
  "instructor":     "Dr. Valentina Restrepo",
  "expected_cases": 6,
  "actual_cases":   8,
  "case_types":     ["Single Implant", "Multiple Implants", "Sinus Lift"],
  "notes":          "Exceeded minimum. Excellent performance."
}
```
Expected: `201` — case log object with `status: "instructor_submitted"`

**Test 2 — Missing required field**
```
POST http://localhost:3001/case-logs
Authorization: Bearer {{clinic_token}}
Content-Type: application/json

{
  "booking_id":    "<real-booking-id>",
  "program_title": "Implant Placement Intensive"
}
```
Expected: `400` — Zod error listing missing fields

**Test 3 — Non-existent booking ID**
```
POST http://localhost:3001/case-logs
Authorization: Bearer {{clinic_token}}
Content-Type: application/json

{
  "booking_id":     "00000000-0000-0000-0000-000000000000",
  "program_title":  "Test",
  "destination":    "Test",
  "instructor":     "Test",
  "expected_cases": 4,
  "actual_cases":   3
}
```
Expected: `404` `{ "error": "Booking not found" }`

**Test 4 — Dentist token (wrong role)**
```
POST http://localhost:3001/case-logs
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

**Test 5 — No token**
```
POST http://localhost:3001/case-logs
```
Expected: `401`

---

### GET /case-logs

**Test 6 — Admin sees all logs**
```
GET http://localhost:3001/case-logs
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array of all case logs including seeded ones, each shaped with `dentist`, `program`, `expectedCases` etc.

**Test 7 — Filter by status**
```
GET http://localhost:3001/case-logs?status=instructor_submitted
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only logs with `status = "instructor_submitted"`

**Test 8 — Filter by status awaiting_submission**
```
GET http://localhost:3001/case-logs?status=awaiting_submission
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only logs not yet submitted

**Test 9 — Clinic sees only their logs**
```
GET http://localhost:3001/case-logs
Authorization: Bearer {{clinic_token}}
```
Expected: `200` — only logs where `user_id` matches the clinic user
(Will be empty unless the clinic user submitted logs — that's fine, empty array `[]` is correct)

**Test 10 — Admin filters by clinic user**
```
GET http://localhost:3001/case-logs?clinic=<clinic-user-id>
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only logs submitted by that clinic user

**Test 11 — Dentist token (wrong role)**
```
GET http://localhost:3001/case-logs
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

**Test 12 — No token**
```
GET http://localhost:3001/case-logs
```
Expected: `401`

---

### PUT /case-logs/:id/confirm

> Copy a case log ID with `status: "instructor_submitted"` from Test 6 or Test 7.

**Test 13 — Admin confirms a submitted log**
```
PUT http://localhost:3001/case-logs/<log-id>/confirm
Authorization: Bearer {{admin_token}}
```
Expected: `200` — case log with `status: "admin_confirmed"` and `confirmed_at` timestamp set

**Test 14 — Confirm already-confirmed log**
```
PUT http://localhost:3001/case-logs/<same-log-id>/confirm
Authorization: Bearer {{admin_token}}
```
Expected: `409` `{ "error": "Case log is already confirmed" }`

**Test 15 — Non-existent log ID**
```
PUT http://localhost:3001/case-logs/00000000-0000-0000-0000-000000000000/confirm
Authorization: Bearer {{admin_token}}
```
Expected: `404` `{ "error": "Case log not found" }`

**Test 16 — Clinic token (wrong role)**
```
PUT http://localhost:3001/case-logs/<log-id>/confirm
Authorization: Bearer {{clinic_token}}
```
Expected: `403`

**Test 17 — No token**
```
PUT http://localhost:3001/case-logs/<log-id>/confirm
```
Expected: `401`

---

### PUT /case-logs/:id/flag

> Use a case log with `actual_cases < expected_cases` — the seeded log 2
> (actual: 5, expected: 6). Get its ID from `GET /case-logs`.

**Test 18 — Admin flags an under-minimum case log**
```
PUT http://localhost:3001/case-logs/<log-id>/flag
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "notes": "One case shortfall. Patient cancelled day 3." }
```
Expected: `200` with both objects:
```json
{
  "caseLog": { "status": "refund_flagged", "refund_flag": true, "refund_deadline": "...", "payout_deadline": "..." },
  "refund":  { "status": "decision_pending", "dentist_name": "...", "flag_date": "...", "decision_deadline": "..." }
}
```

**Test 19 — Verify refund was auto-created**
```
GET http://localhost:3001/refunds
Authorization: Bearer {{admin_token}}
```
Expected: `200` — refund record appears with `status: "decision_pending"`

**Test 20 — Verify commission was held**

Check in Supabase SQL Editor:
```sql
SELECT status FROM commissions 
WHERE booking_id = '<booking-id-from-flagged-log>';
```
Expected: `status = 'held_refund_review'`

**Test 21 — Flag already-flagged log**
```
PUT http://localhost:3001/case-logs/<same-log-id>/flag
Authorization: Bearer {{admin_token}}
```
Expected: `409` `{ "error": "Case log is already flagged for refund" }`

**Test 22 — Clinic token (wrong role)**
```
PUT http://localhost:3001/case-logs/<log-id>/flag
Authorization: Bearer {{clinic_token}}
```
Expected: `403`

**Test 23 — No token**
```
PUT http://localhost:3001/case-logs/<log-id>/flag
```
Expected: `401`

---

### GET /refunds

**Test 24 — Admin sees all refunds**
```
GET http://localhost:3001/refunds
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array with at least 2 refunds (1 seeded + 1 created in Test 18), each shaped with `dentist`, `paidAmount`, `flagDate`, `decisionDeadline` etc.

**Test 25 — Filter by status=decision_pending**
```
GET http://localhost:3001/refunds?status=decision_pending
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only unresolved refunds

**Test 26 — Filter by status=resolved_partial**
```
GET http://localhost:3001/refunds?status=resolved_partial
Authorization: Bearer {{admin_token}}
```
Expected: `200` — empty array (none resolved yet — that's correct)

**Test 27 — Dentist token (wrong role)**
```
GET http://localhost:3001/refunds
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

**Test 28 — No token**
```
GET http://localhost:3001/refunds
```
Expected: `401`

---

### PUT /refunds/:id/decide

> Copy a refund ID with `status: "decision_pending"` from Test 24.

**Test 29 — Decision: none (no refund)**
```
PUT http://localhost:3001/refunds/<refund-id>/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "decision":        "none",
  "resolution_note": "Case shortfall due to patient cancellation — outside clinic control."
}
```
Expected: `200` — refund with `status: "resolved_no_refund"`, `resolved_at` set

**Test 30 — Verify commission was released after "none" decision**

```sql
SELECT status FROM commissions 
WHERE booking_id = '<booking-id>';
```
Expected: `status = 'approved'` (released from held_refund_review)

**Test 31 — Decision: partial refund**

Use the seeded refund (from Step 2) which is still `decision_pending`:
```
PUT http://localhost:3001/refunds/<seeded-refund-id>/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "decision":        "partial",
  "refund_amount":   630,
  "resolution_note": "15% partial refund — one case shortfall."
}
```
Expected: `200` — refund with `status: "resolved_partial"`, `refund_amount: 630`

**Test 32 — Decision: full refund**

Seed a fresh refund first to test this:
```sql
INSERT INTO refunds (dentist_name, program, paid_amount, expected_cases, actual_cases, flag_date, decision_deadline, payout_deadline, status)
VALUES ('Test Dentist', 'Test Program', 3200, 5, 0, CURRENT_DATE, CURRENT_DATE + 7, CURRENT_DATE + 21, 'decision_pending')
RETURNING id;
```
Then:
```
PUT http://localhost:3001/refunds/<new-refund-id>/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "decision":        "full",
  "refund_amount":   3200,
  "resolution_note": "Program cancelled. Full refund issued."
}
```
Expected: `200` — refund with `status: "resolved_full"`

**Test 33 — Re-decide already-resolved refund**
```
PUT http://localhost:3001/refunds/<resolved-refund-id>/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "decision": "none" }
```
Expected: `409` `{ "error": "Refund has already been resolved" }`

**Test 34 — Invalid decision value**
```
PUT http://localhost:3001/refunds/<refund-id>/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "decision": "maybe" }
```
Expected: `400` Zod validation error

**Test 35 — Non-existent refund ID**
```
PUT http://localhost:3001/refunds/00000000-0000-0000-0000-000000000000/decide
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "decision": "none" }
```
Expected: `404` `{ "error": "Refund not found" }`

**Test 36 — Dentist token (wrong role)**
```
PUT http://localhost:3001/refunds/<refund-id>/decide
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

**Test 37 — No token**
```
PUT http://localhost:3001/refunds/<refund-id>/decide
```
Expected: `401`

---

## Common Issues — Phase 6

| Problem | Fix |
|---|---|
| `POST /case-logs` returns 403 for clinic user | Check `users` table — confirm `role = 'clinic'` for `clinic@riverdental.com` |
| `GET /case-logs` dentist field is empty string | Users table missing `first_name`/`last_name` — update the dentist user row |
| `PUT /flag` refund insert fails | Check `case_log_id` and `booking_id` foreign keys — confirm the seeded booking id is valid |
| Commission not held after flag | No commission row exists for that booking — seed one first or skip Test 20 |
| `PUT /decide` with "none" doesn't release commission | Commission `booking_id` must match — verify with SQL check in Test 30 |
| `refund_status` enum error on insert | Valid values are only: `decision_pending`, `resolved_full`, `resolved_partial`, `resolved_no_refund` |
| `case_status` enum error on update | Valid values are only: `awaiting_submission`, `instructor_submitted`, `admin_confirmed`, `refund_flagged` |
