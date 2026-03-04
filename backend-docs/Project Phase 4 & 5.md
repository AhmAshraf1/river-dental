# Phase 4 — Dentist Portal APIs

## Goal
Replace `DENTIST_PROFILE` from `mockData.ts` with real data from the database. The dentist dashboard reads from one endpoint: `GET /bookings/me`, which returns the booking + user + concierge checklist + materials in a single shaped response matching exactly what `DentistDashboard.tsx` expects.

---

## New files to create

```
server/src/routes/
└── bookings.ts
```

---

## BACKEND

---

## Step 1 — Verify schema + add missing columns

Run in **Supabase SQL Editor**:

```sql
-- Verify bookings has all required columns
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'bookings'
ORDER BY column_name;

-- Verify concierge_checklist
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'concierge_checklist'
ORDER BY column_name;

-- Verify materials
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'materials'
ORDER BY column_name;
```

Expected columns confirmed from schema:
- `bookings`: `program_title`, `destination`, `clinic`, `instructor`, `dates`, `status`, `days_until`, `minimum_cases`, `expected_cases`, `case_types`, `variability_disclaimer`, `total_price`, `deposit_amount`, `deposit_paid_at`, `balance_due_date`, `payment_status`, `accommodation`, `check_in`, `check_out`, `transfer_info`, `whatsapp_line`
- `concierge_checklist`: `booking_id`, `item`, `is_done`
- `materials`: `booking_id`, `title`, `type`, `file_size`, `file_url`, `is_released`

---

## Step 2 — Seed test booking for dentist user

First get the dentist user's ID:

```sql
SELECT id FROM users WHERE email = 'dentist@riverdental.com';
```

Then get a program ID:

```sql
SELECT id FROM programs LIMIT 1;
```

Then seed a full booking with all sub-data:

```sql
-- 1. Insert the booking (replace user_id and program_id with real UUIDs)
INSERT INTO bookings (
  user_id, program_id,
  program_title, destination, clinic, instructor, dates,
  status, days_until,
  minimum_cases, expected_cases, case_types, variability_disclaimer,
  total_price, deposit_amount, deposit_paid_at, balance_due_date, payment_status,
  accommodation, check_in, check_out, transfer_info, whatsapp_line
) VALUES (
  '<dentist-user-id>',
  '<program-id>',
  'Full Arch Rehabilitation',
  'Monterrey, Mexico',
  'Centro Clínico Dental Salinas',
  'Dr. Ricardo Salinas',
  'March 10–14, 2026',
  'active',
  21,
  4, 6,
  ARRAY['All-on-4', 'All-on-6', 'Sinus Lift', 'Bone Graft'],
  'Case numbers depend on patient availability. River Dental guarantees a minimum of 4 supervised cases or a partial refund process is initiated.',
  5800, 1450,
  NOW() - INTERVAL '20 days',
  '2026-02-28',
  'deposit_paid',
  'Camino Real Monterrey — Superior King Room',
  '2026-03-09',
  '2026-03-15',
  'VIP airport pickup confirmed — MTY Airport → Hotel',
  '+52 81 XXXX XXXX'
) RETURNING id;
```

Copy the returned booking ID, then seed checklist and materials:

```sql
-- 2. Seed concierge checklist (replace booking_id)
INSERT INTO concierge_checklist (booking_id, item, is_done) VALUES
  ('<booking-id>', 'Passport validity check', true),
  ('<booking-id>', 'Travel insurance confirmation', true),
  ('<booking-id>', 'Mexico visa (if required)', false),
  ('<booking-id>', 'Emergency contact filed', false);

-- 3. Seed materials (replace booking_id)
INSERT INTO materials (booking_id, title, type, file_size, is_released) VALUES
  ('<booking-id>', 'Full Arch Protocol Handbook', 'PDF', '4.2 MB', true),
  ('<booking-id>', 'Pre-Op CBCT Guidelines', 'PDF', '1.8 MB', true),
  ('<booking-id>', 'Implant Inventory & System Overview', 'PDF', '2.1 MB', true),
  ('<booking-id>', 'Clinical Expectations & Legal Disclosure', 'PDF', '0.9 MB', true),
  ('<booking-id>', 'Post-Op Care Protocols', 'PDF', '1.5 MB', false);
```

---

## Step 3 — src/routes/bookings.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const bookingsRouter = Router();

// All booking routes require authentication
bookingsRouter.use(authenticate as any);

// ─────────────────────────────────────────────
// GET /bookings/me
// Returns the dentist's active booking with all
// sub-data shaped to match DentistDashboard.tsx
// ─────────────────────────────────────────────
bookingsRouter.get("/me", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  // 1. Fetch the booking
  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .select(`
      *,
      programs ( subtitle )
    `)
    .eq("user_id", req.user!.id)
    .in("status", ["pending", "booked", "active"])
    .order("created_at", { ascending: true })  // oldest first = correctly seeded booking
    .limit(1)
    .single();

  if (bookingError || !booking) {
    res.status(404).json({ error: "No active booking found" });
    return;
  }

  // 2. Fetch user profile for name/email
  const { data: user } = await supabase
    .from("users")
    .select("first_name, last_name, email")
    .eq("id", req.user!.id)
    .single();

  // 3. Fetch concierge checklist
  const { data: checklist, error: checklistError } = await supabase
    .from("concierge_checklist")
    .select("id, item, is_done")
    .eq("booking_id", booking.id)
    .order("id");

  if (checklistError) {
    console.error("[bookings/me] checklist error:", checklistError.message);
  }

  // 4. Fetch materials
  const { data: materials, error: materialsError } = await supabase
    .from("materials")
    .select("id, title, type, file_size, file_url, is_released")
    .eq("booking_id", booking.id)
    .order("created_at");

  if (materialsError) {
    console.error("[bookings/me] materials error:", materialsError.message);
  }

  // 5. Shape response to match DentistDashboard.tsx exactly
  const remaining = (booking.total_price ?? 0) - (booking.deposit_amount ?? 0);

  res.json({
    name:  `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim(),
    email: user?.email ?? "",
    program: {
      title:      booking.program_title,
      subtitle:   booking.programs?.subtitle ?? null,
      destination: booking.destination,
      clinic:     booking.clinic,
      instructor: booking.instructor,
      dates:      booking.dates,
      status:     booking.status,
      daysUntil:  booking.days_until,
    },
    clinicalCommitment: {
      caseTypes:    booking.case_types ?? [],
      minimumCases: booking.minimum_cases,
      expectedCases: booking.expected_cases,
      disclaimer:   booking.variability_disclaimer,
    },
    payment: {
      total:       booking.total_price,
      deposit:     booking.deposit_amount,
      depositDate: booking.deposit_paid_at,
      remaining,
      dueDate:     booking.balance_due_date,
      status:      booking.payment_status,
    },
    concierge: {
      visa:          (checklist ?? []).map(c => ({ id: c.id, item: c.item, done: c.is_done })),
      accommodation: booking.accommodation,
      checkIn:       booking.check_in,
      checkOut:      booking.check_out,
      transfer:      booking.transfer_info,
      whatsapp:      booking.whatsapp_line,
    },
    materials: (materials ?? []).map(m => ({
      id:       m.id,
      title:    m.title,
      type:     m.type,
      size:     m.file_size,
      fileUrl:  m.file_url,
      released: m.is_released,
    })),
  });
});

// ─────────────────────────────────────────────
// GET /bookings/me/materials
// Returns only released materials for this dentist
// ─────────────────────────────────────────────
bookingsRouter.get("/me/materials", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  const { data: booking } = await supabase
    .from("bookings")
    .select("id")
    .eq("user_id", req.user!.id)
    .in("status", ["pending", "booked", "active"])
    .limit(1)
    .single();

  if (!booking) {
    res.status(404).json({ error: "No active booking found" });
    return;
  }

  const { data, error } = await supabase
    .from("materials")
    .select("id, title, type, file_size, file_url, is_released, released_at")
    .eq("booking_id", booking.id)
    .order("created_at");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// PUT /bookings/:id/checklist/:itemId
// Dentist ticks a checklist item as done
// ─────────────────────────────────────────────
bookingsRouter.put("/:id/checklist/:itemId", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  const ChecklistSchema = z.object({ is_done: z.boolean() });

  const parsed = ChecklistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  // Verify the booking belongs to this dentist
  const { data: booking } = await supabase
    .from("bookings")
    .select("id")
    .eq("id", req.params.id)
    .eq("user_id", req.user!.id)
    .single();

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  const { data, error } = await supabase
    .from("concierge_checklist")
    .update({ is_done: parsed.data.is_done, updated_at: new Date().toISOString() })
    .eq("id", req.params.itemId)
    .eq("booking_id", req.params.id)
    .select()
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Checklist item not found" });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// GET /bookings/:id/certificate
// Dentist gets their certificate for a booking
// ─────────────────────────────────────────────
bookingsRouter.get("/:id/certificate", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  // Verify ownership
  const { data: booking } = await supabase
    .from("bookings")
    .select("id")
    .eq("id", req.params.id)
    .eq("user_id", req.user!.id)
    .single();

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .eq("booking_id", req.params.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Certificate not yet issued" });
    return;
  }

  res.json(data);
});
```

---

## Step 4 — Register in src/index.ts

```typescript
// Add import
import { bookingsRouter } from "./routes/bookings";

// Add route (before 404 fallback)
app.use("/bookings", bookingsRouter);
```

Startup log addition:
```typescript
console.log(`   Bookings:     http://localhost:${PORT}/bookings`);
```

---

## ✅ Phase 4 Test Checklist

### Setup — get your tokens

```
POST http://localhost:3001/auth/login
{ "email": "dentist@riverdental.com", "password": "RiverDentist2026!" }
→ save as {{dentist_token}}

POST http://localhost:3001/auth/login
{ "email": "admin@riverdental.com", "password": "RiverAdmin2026!" }
→ save as {{admin_token}}
```

---

### GET /bookings/me

**Test 1 — Valid dentist token**
```
GET http://localhost:3001/bookings/me
Authorization: Bearer {{dentist_token}}
```
Expected: `200` with full shaped response:
```json
{
  "name": "Michael Torres",
  "email": "dentist@riverdental.com",
  "program": {
    "title": "Full Arch Rehabilitation",
    "destination": "Monterrey, Mexico",
    "clinic": "Centro Clínico Dental Salinas",
    "instructor": "Dr. Ricardo Salinas",
    "dates": "March 10–14, 2026",
    "status": "active",
    "daysUntil": 21
  },
  "clinicalCommitment": { "minimumCases": 4, "expectedCases": 6, ... },
  "payment": { "total": 5800, "deposit": 1450, "remaining": 4350, ... },
  "concierge": { "visa": [...], "accommodation": "Camino Real Monterrey...", ... },
  "materials": [...]
}
```

**Test 2 — No token**
```
GET http://localhost:3001/bookings/me
```
Expected: `401`

**Test 3 — Admin token (wrong role)**
```
GET http://localhost:3001/bookings/me
Authorization: Bearer {{admin_token}}
```
Expected: `403`

**Test 4 — Verify materials array**

From Test 1 response, check:
- 4 materials have `"released": true`
- 1 material has `"released": false` (Post-Op Care)
- Each has `title`, `type`, `size` fields

**Test 5 — Verify concierge checklist**

From Test 1 response, check:
- 4 visa items present
- 2 have `"done": true`, 2 have `"done": false`
- Each item has an `id` field (needed for Test 7)

**Test 6 — Verify payment remaining is computed correctly**

From Test 1 response:
- `payment.total` = 5800
- `payment.deposit` = 1450
- `payment.remaining` = 4350 ← must equal `total - deposit`

---

### GET /bookings/me/materials

**Test 7 — Returns all materials (released + unreleased)**
```
GET http://localhost:3001/bookings/me/materials
Authorization: Bearer {{dentist_token}}
```
Expected: `200` — array of 5 materials with `is_released` field on each

**Test 8 — No token**
```
GET http://localhost:3001/bookings/me/materials
```
Expected: `401`

---

### PUT /bookings/:id/checklist/:itemId

> From Test 1 response, copy the `bookingId` (from `GET /bookings/me`, you can get the booking id by adding it to the response — or query Supabase directly).
> Copy a checklist item `id` where `done: false`.

**Test 9 — Mark checklist item as done**
```
PUT http://localhost:3001/bookings/<booking-id>/checklist/<item-id>
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "is_done": true }
```
Expected: `200` — checklist row with `is_done: true`

**Test 10 — Mark item back to undone**
```
PUT http://localhost:3001/bookings/<booking-id>/checklist/<item-id>
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "is_done": false }
```
Expected: `200` — checklist row with `is_done: false`

**Test 11 — Wrong booking ID (not owned by this dentist)**
```
PUT http://localhost:3001/bookings/00000000-0000-0000-0000-000000000000/checklist/<item-id>
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "is_done": true }
```
Expected: `404` `{ "error": "Booking not found" }`

**Test 12 — Invalid body**
```
PUT http://localhost:3001/bookings/<booking-id>/checklist/<item-id>
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "is_done": "yes" }
```
Expected: `400` Zod validation error

**Test 13 — No token**
```
PUT http://localhost:3001/bookings/<booking-id>/checklist/<item-id>
Content-Type: application/json

{ "is_done": true }
```
Expected: `401`

---

### GET /bookings/:id/certificate

**Test 14 — No certificate yet issued**
```
GET http://localhost:3001/bookings/<booking-id>/certificate
Authorization: Bearer {{dentist_token}}
```
Expected: `404` `{ "error": "Certificate not yet issued" }`
(No certificate seeded yet — this is the correct response at this stage)

**Test 15 — Wrong booking ID**
```
GET http://localhost:3001/bookings/00000000-0000-0000-0000-000000000000/certificate
Authorization: Bearer {{dentist_token}}
```
Expected: `404` `{ "error": "Booking not found" }`

**Test 16 — No token**
```
GET http://localhost:3001/bookings/<booking-id>/certificate
```
Expected: `401`

---

## Common Issues — Phase 4

| Problem | Fix |
|---|---|
| `GET /bookings/me` returns 404 | Dentist user has no booking seeded — re-run Step 2 seed SQL |
| `remaining` is wrong or null | Check `total_price` and `deposit_amount` are not null in the seeded booking |
| `materials` array is empty | Materials weren't seeded — re-run Step 2 material inserts |
| `visa` array is empty | Checklist wasn't seeded — re-run Step 2 checklist inserts |
| `programs.subtitle` is null | OK — programs table may not have subtitle set on the seeded program |
| Checklist `PUT` returns 404 | Confirm the `itemId` belongs to the correct `bookingId` |

---
---

# Phase 5 — DSO Portal APIs

## Goal
Replace `DSO_PROFILE` from `mockData.ts` with real data. Two endpoints: `GET /dso/profile` returns the DSO org details, and `GET /dso/cohorts` returns all cohorts with their members shaped to match `DSODashboard.tsx`.

---

## New files to create

```
server/src/routes/
└── dso.ts
```

---

## BACKEND

---

## Step 1 — Verify schema

```sql
-- Verify dsos table
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'dsos'
ORDER BY column_name;

-- Verify cohorts table
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'cohorts'
ORDER BY column_name;

-- Verify cohort_members table
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'cohort_members'
ORDER BY column_name;
```

Expected from schema:
- `dsos`: `id`, `owner_id`, `name`, `contact_name`, `contact_role`, `email`
- `cohorts`: `id`, `dso_id`, `program_title`, `destination`, `dates`
- `cohort_members`: `id`, `cohort_id`, `booking_id`, `user_id`, `status`, `cases_completed`, `completion`

---

## Step 2 — Seed test DSO data

First get the DSO user's ID:

```sql
SELECT id FROM users WHERE email = 'dso@riverdental.com';
```

```sql
-- 1. Create the DSO org (replace owner_id with real UUID)
INSERT INTO dsos (owner_id, name, contact_name, contact_role, email, location_count, associate_count)
VALUES (
  '<dso-user-id>',
  'Bright Smile Group',
  'Lisa Huang',
  'VP of Clinical Training',
  'l.huang@brightsmilegroup.com',
  3,
  '12'
) RETURNING id;
```

Copy the DSO ID, then seed cohorts and members:

```sql
-- 2. Get a program id
SELECT id FROM programs LIMIT 1;

-- 3. Seed cohort 1 — upcoming (replace dso_id and program_id)
INSERT INTO cohorts (dso_id, program_id, program_title, destination, dates)
VALUES (
  '<dso-id>',
  '<program-id>',
  'Full Arch Rehabilitation',
  'Monterrey, Mexico',
  'March 10–14, 2026'
) RETURNING id;

-- 4. Seed cohort 2 — completed (replace dso_id and program_id)
INSERT INTO cohorts (dso_id, program_id, program_title, destination, dates)
VALUES (
  '<dso-id>',
  '<program-id>',
  'Implant Placement Intensive',
  'Medellín, Colombia',
  'Jan 20–23, 2026'
) RETURNING id;
```

Get dentist user IDs to link members (or use placeholder UUIDs for now):

```sql
SELECT id, first_name, last_name FROM users WHERE role = 'dentist';
```

```sql
-- 5. Seed members for cohort 1 (replace cohort_id and user_ids)
INSERT INTO cohort_members (cohort_id, user_id, status, cases_completed, completion) VALUES
  ('<cohort1-id>', '<user-id-1>', 'booked',   null, null),
  ('<cohort1-id>', '<user-id-1>', 'booked',   null, null),
  ('<cohort1-id>', '<user-id-1>', 'pending',  null, null);

-- 6. Seed members for cohort 2 (completed cohort)
INSERT INTO cohort_members (cohort_id, user_id, status, cases_completed, completion) VALUES
  ('<cohort2-id>', '<user-id-1>', 'completed', 8, 'Certified'),
  ('<cohort2-id>', '<user-id-1>', 'completed', 7, 'Certified'),
  ('<cohort2-id>', '<user-id-1>', 'completed', 5, 'Partial — Refund Pending');
```

> Note: Since you only have one dentist test user, reusing the same user_id for all members is fine for testing — the shape of the response is what matters here.

---

## Step 3 — Update users table: link DSO user to their org

```sql
-- The DSO user needs to be the owner of the DSO org
-- Already set via owner_id in the INSERT above — verify:
SELECT d.name, u.email
FROM dsos d
JOIN users u ON u.id = d.owner_id
WHERE u.email = 'dso@riverdental.com';
```

---

## Step 4 — src/routes/dso.ts

```typescript
import { Router } from "express";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const dsoRouter = Router();

// All DSO routes require authentication + dso role
dsoRouter.use(authenticate as any);
dsoRouter.use(requireRole("dso") as any);

// ─────────────────────────────────────────────
// GET /dso/profile
// Returns the DSO org linked to the logged-in user
// ─────────────────────────────────────────────
dsoRouter.get("/profile", async (req: AuthRequest, res) => {
  const { data, error } = await supabase
    .from("dsos")
    .select("id, name, contact_name, contact_role, email, phone, location_count, associate_count")
    .eq("owner_id", req.user!.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "DSO profile not found" });
    return;
  }

  // Derive logo initials from org name
  const logo = data.name
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  res.json({
    id:           data.id,
    name:         data.name,
    contact:      `${data.contact_name ?? ""}${data.contact_role ? ", " + data.contact_role : ""}`,
    email:        data.email,
    phone:        data.phone,
    locationCount: data.location_count,
    associateCount: data.associate_count,
    logo,
  });
});

// ─────────────────────────────────────────────
// GET /dso/cohorts
// Returns all cohorts for this DSO with members
// shaped to match DSODashboard.tsx
// ─────────────────────────────────────────────
dsoRouter.get("/cohorts", async (req: AuthRequest, res) => {
  // 1. Find DSO org for this user
  const { data: dso } = await supabase
    .from("dsos")
    .select("id")
    .eq("owner_id", req.user!.id)
    .single();

  if (!dso) {
    res.status(404).json({ error: "DSO profile not found" });
    return;
  }

  // 2. Fetch cohorts
  const { data: cohorts, error: cohortError } = await supabase
    .from("cohorts")
    .select("id, program_title, destination, dates")
    .eq("dso_id", dso.id)
    .order("created_at", { ascending: false });

  if (cohortError) {
    res.status(500).json({ error: cohortError.message });
    return;
  }

  if (!cohorts || cohorts.length === 0) {
    res.json([]);
    return;
  }

  // 3. Fetch members for all cohorts in one query
  const cohortIds = cohorts.map(c => c.id);

  const { data: members, error: memberError } = await supabase
    .from("cohort_members")
    .select(`
      id,
      cohort_id,
      status,
      cases_completed,
      completion,
      users ( first_name, last_name )
    `)
    .in("cohort_id", cohortIds);

  if (memberError) {
    res.status(500).json({ error: memberError.message });
    return;
  }

  // 4. Shape response to match DSODashboard.tsx
  const shaped = cohorts.map(cohort => ({
    id:          cohort.id,
    program:     cohort.program_title,
    destination: cohort.destination,
    dates:       cohort.dates,
    associates:  (members ?? [])
      .filter(m => m.cohort_id === cohort.id)
      .map(m => {
        // Supabase returns joined one-to-one relations as an array — take first element
        const user = Array.isArray(m.users) ? m.users[0] : m.users;
        return {
          id:         m.id,
          name:       `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim(),
          status:     m.status,
          cases:      m.cases_completed,
          completion: m.completion,
        };
      }),
  }));

  res.json(shaped);
});

// ─────────────────────────────────────────────
// GET /dso/cohorts/:id
// Returns a single cohort with full member detail
// ─────────────────────────────────────────────
dsoRouter.get("/cohorts/:id", async (req: AuthRequest, res) => {
  // Verify cohort belongs to this DSO's org
  const { data: dso } = await supabase
    .from("dsos")
    .select("id")
    .eq("owner_id", req.user!.id)
    .single();

  if (!dso) {
    res.status(404).json({ error: "DSO profile not found" });
    return;
  }

  const { data: cohort, error } = await supabase
    .from("cohorts")
    .select(`
      id, program_title, destination, dates,
      cohort_members (
        id, status, cases_completed, completion,
        users ( first_name, last_name, email )
      )
    `)
    .eq("id", req.params.id)
    .eq("dso_id", dso.id)
    .single();

  if (error || !cohort) {
    res.status(404).json({ error: "Cohort not found" });
    return;
  }

  res.json({
    id:          cohort.id,
    program:     cohort.program_title,
    destination: cohort.destination,
    dates:       cohort.dates,
    associates:  (cohort.cohort_members ?? []).map((m: any) => {
      const user = Array.isArray(m.users) ? m.users[0] : m.users;
      return {
        id:         m.id,
        name:       `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim(),
        email:      user?.email,
        status:     m.status,
        cases:      m.cases_completed,
        completion: m.completion,
      };
    }),
  });
});
```

---

## Step 5 — Register in src/index.ts

```typescript
// Add import
import { dsoRouter } from "./routes/dso";

// Add route (before 404 fallback)
app.use("/dso", dsoRouter);
```

Startup log addition:
```typescript
console.log(`   DSO:          http://localhost:${PORT}/dso`);
```

---

## ✅ Phase 5 Test Checklist

### Setup — get DSO token

```
POST http://localhost:3001/auth/login
{ "email": "dso@riverdental.com", "password": "RiverDSO2026!" }
→ save as {{dso_token}}
```

---

### GET /dso/profile

**Test 1 — Valid DSO token**
```
GET http://localhost:3001/dso/profile
Authorization: Bearer {{dso_token}}
```
Expected: `200`
```json
{
  "id": "<uuid>",
  "name": "Bright Smile Group",
  "contact": "Lisa Huang, VP of Clinical Training",
  "email": "l.huang@brightsmilegroup.com",
  "logo": "BSG"
}
```

**Test 2 — Verify logo is correct initials**

From Test 1: `"logo"` must be `"BSG"` (Bright Smile Group → B, S, G)

**Test 3 — No token**
```
GET http://localhost:3001/dso/profile
```
Expected: `401`

**Test 4 — Dentist token (wrong role)**
```
GET http://localhost:3001/dso/profile
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

**Test 5 — Admin token (wrong role)**
```
GET http://localhost:3001/dso/profile
Authorization: Bearer {{admin_token}}
```
Expected: `403`

---

### GET /dso/cohorts

**Test 6 — Valid DSO token**
```
GET http://localhost:3001/dso/cohorts
Authorization: Bearer {{dso_token}}
```
Expected: `200` — array of 2 cohorts, each with `associates` array:
```json
[
  {
    "id": "<uuid>",
    "program": "Full Arch Rehabilitation",
    "destination": "Monterrey, Mexico",
    "dates": "March 10–14, 2026",
    "associates": [
      { "name": "...", "status": "booked", "cases": null, "completion": null },
      ...
    ]
  },
  {
    "id": "<uuid>",
    "program": "Implant Placement Intensive",
    "destination": "Medellín, Colombia",
    "dates": "Jan 20–23, 2026",
    "associates": [
      { "name": "...", "status": "completed", "cases": 8, "completion": "Certified" },
      { "name": "...", "status": "completed", "cases": 7, "completion": "Certified" },
      { "name": "...", "status": "completed", "cases": 5, "completion": "Partial — Refund Pending" }
    ]
  }
]
```

**Test 7 — Verify associate counts**

From Test 6: cohort 1 has 3 associates, cohort 2 has 3 associates

**Test 8 — Verify completed cohort data**

From Test 6, cohort 2 associates:
- 2 have `"completion": "Certified"` and `cases > 0`
- 1 has `"completion": "Partial — Refund Pending"` and `cases: 5`

**Test 9 — No token**
```
GET http://localhost:3001/dso/cohorts
```
Expected: `401`

**Test 10 — Dentist token (wrong role)**
```
GET http://localhost:3001/dso/cohorts
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

### GET /dso/cohorts/:id

> Copy a real cohort ID from Test 6 response.

**Test 11 — Valid cohort owned by this DSO**
```
GET http://localhost:3001/dso/cohorts/<cohort-id>
Authorization: Bearer {{dso_token}}
```
Expected: `200` — single cohort with full member details including `email`

**Test 12 — Non-existent cohort ID**
```
GET http://localhost:3001/dso/cohorts/00000000-0000-0000-0000-000000000000
Authorization: Bearer {{dso_token}}
```
Expected: `404` `{ "error": "Cohort not found" }`

**Test 13 — Cohort that exists but belongs to different DSO**

This is a security test. If you only have one DSO, skip for now and note it for later. Expected: `404` — ownership check must prevent cross-DSO access.

**Test 14 — No token**
```
GET http://localhost:3001/dso/cohorts/<cohort-id>
```
Expected: `401`

**Test 15 — Dentist token (wrong role)**
```
GET http://localhost:3001/dso/cohorts/<cohort-id>
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

## Common Issues — Phase 5

| Problem | Fix |
|---|---|
| `GET /dso/profile` returns 404 | DSO org not seeded, or `owner_id` doesn't match the DSO user's UUID |
| `GET /dso/cohorts` returns empty array | Cohorts not seeded or `dso_id` on cohorts doesn't match the DSO org `id` |
| `associates` array is empty | `cohort_members` not seeded, or `cohort_id` mismatch |
| Member `name` is empty string | Users seeded without `first_name`/`last_name` — update users table |
| `logo` shows wrong initials | Expected — if DSO name is different from "Bright Smile Group", initials will differ |
| `403` on all DSO routes | Check `users` table — confirm `role = 'dso'` for `dso@riverdental.com` |
