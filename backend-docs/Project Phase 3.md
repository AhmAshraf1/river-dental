# Phase 3 — Admin Panel APIs

## Goal
Build all admin-only endpoints so that every admin screen works with real database data instead of `mockData.ts`. All routes are protected behind `authenticate` + `requireRole("admin")`.

---

## New files to create

```
server/src/routes/
└── admin.ts
```

---

## BACKEND

---

## Step 1 — Verify your database columns

Before writing any code, confirm the required columns exist. Run each query in the **Supabase SQL Editor**:

```sql
-- applications table needs: status, rep_code
SELECT column_name FROM information_schema.columns
WHERE table_name = 'applications'
ORDER BY column_name;

-- programs table needs: deleted_at
SELECT column_name FROM information_schema.columns
WHERE table_name = 'programs'
ORDER BY column_name;

-- reps table needs: code, commission_rate, first_name, last_name, email
SELECT column_name FROM information_schema.columns
WHERE table_name = 'reps'
ORDER BY column_name;

-- commissions table needs: status, rep_id, booking_id
SELECT column_name FROM information_schema.columns
WHERE table_name = 'commissions'
ORDER BY column_name;

-- bookings table needs: status, total_price
SELECT column_name FROM information_schema.columns
WHERE table_name = 'bookings'
ORDER BY column_name;
```

If any column is missing, add it before continuing:

```sql
-- Add status to applications if missing
ALTER TABLE applications ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';

-- Add rep_code to applications if missing
ALTER TABLE applications ADD COLUMN IF NOT EXISTS rep_code TEXT;

-- Add deleted_at to programs if missing
ALTER TABLE programs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Add status to commissions if missing
ALTER TABLE commissions ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
```

---

## Step 2 — Seed test data

You need rows in the DB to test against. Run this in the **SQL Editor**:

```sql
-- Seed a test program (get a real destination_id from your destinations table first)
INSERT INTO programs (title, destination_id, duration_days, price, case_minimum, description)
SELECT 'Implant Fundamentals', id, 5, 4500, 10, 'Hands-on implant training'
FROM destinations LIMIT 1;

-- Seed a test rep
INSERT INTO reps (first_name, last_name, email, commission_rate, code)
VALUES ('Jane', 'Smith', 'jane@example.com', 0.10, 'JS-2026');

-- Seed a test lead (application)
INSERT INTO applications (first_name, last_name, email, country, procedure, status)
VALUES ('John', 'Doe', 'john@example.com', 'USA', 'implants', 'pending');
```

After running, verify in **Table Editor** that rows appear in `programs`, `reps`, and `applications`.

---

## Step 3 — src/routes/admin.ts

Create this file at `server/src/routes/admin.ts`:

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const adminRouter = Router();

// All admin routes require authentication + admin role
// Cast to 'any' to satisfy Express router.use() typing with AuthRequest
adminRouter.use(authenticate as any);
adminRouter.use(requireRole("admin") as any);

// ─────────────────────────────────────────────
// GET /admin/stats
// ─────────────────────────────────────────────
adminRouter.get("/stats", async (_req, res) => {
  const [
    { count: totalLeads },
    { count: activeBookings },
    { count: pendingRefunds },
    { data: revenueData },
  ] = await Promise.all([
    supabase.from("applications").select("*", { count: "exact", head: true }),
    supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("refunds").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("bookings").select("total_price").eq("status", "active"),
  ]);

  const totalRevenue = revenueData?.reduce((sum, b) => sum + (b.total_price ?? 0), 0) ?? 0;

  res.json({
    totalLeads:     totalLeads     ?? 0,
    activeBookings: activeBookings ?? 0,
    pendingRefunds: pendingRefunds ?? 0,
    totalRevenue,
  });
});

// ─────────────────────────────────────────────
// GET /admin/leads
// Optional filters: status, country, procedure, rep, limit
// ─────────────────────────────────────────────
adminRouter.get("/leads", async (req, res) => {
  const { status, country, procedure, rep, limit } = req.query;

  let query = supabase
    .from("applications")
    .select("*")
    .order("created_at", { ascending: false });

  if (status)    query = query.eq("status",    status);
  if (country)   query = query.eq("country",   country);
  if (procedure) query = query.eq("procedure", procedure);
  if (rep)       query = query.eq("rep_code",  rep);
  if (limit)     query = query.limit(Number(limit));

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// PUT /admin/leads/:id/status
// ─────────────────────────────────────────────
const LeadStatusSchema = z.object({
  status: z.enum(["pending", "approved", "declined", "in_discussion"]),
});

adminRouter.put("/leads/:id/status", async (req, res) => {
  const parsed = LeadStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("applications")
    .select("id")
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  const { data, error } = await supabase
    .from("applications")
    .update({ status: parsed.data.status })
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
// POST /admin/programs
// ─────────────────────────────────────────────
const ProgramSchema = z.object({
  title:          z.string().min(1),
  destination_id: z.string().uuid(),
  duration_days:  z.number().int().positive(),
  price:          z.number().positive(),
  case_minimum:   z.number().int().positive(),
  description:    z.string().optional(),
  start_date:     z.string().optional(),
  end_date:       z.string().optional(),
});

adminRouter.post("/programs", async (req, res) => {
  const parsed = ProgramSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: duplicate } = await supabase
    .from("programs")
    .select("id")
    .eq("title", parsed.data.title)
    .maybeSingle();

  if (duplicate) {
    res.status(409).json({ error: "A program with this title already exists" });
    return;
  }

  const { data, error } = await supabase
    .from("programs")
    .insert(parsed.data)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.status(201).json(data);
});

// ─────────────────────────────────────────────
// PUT /admin/programs/:id
// ─────────────────────────────────────────────
const ProgramUpdateSchema = ProgramSchema.partial();

adminRouter.put("/programs/:id", async (req, res) => {
  const parsed = ProgramUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("programs")
    .select("id, deleted_at")
    .eq("id", req.params.id)
    .single();

  if (!existing || existing.deleted_at) {
    res.status(404).json({ error: "Program not found" });
    return;
  }

  const { data, error } = await supabase
    .from("programs")
    .update(parsed.data)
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
// DELETE /admin/programs/:id  (soft delete)
// ─────────────────────────────────────────────
adminRouter.delete("/programs/:id", async (req, res) => {
  const { data: existing } = await supabase
    .from("programs")
    .select("id, deleted_at")
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Program not found" });
    return;
  }

  if (existing.deleted_at) {
    res.status(409).json({ error: "Program is already deleted" });
    return;
  }

  const { data, error } = await supabase
    .from("programs")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json({ ok: true, deleted_at: data.deleted_at });
});

// ─────────────────────────────────────────────
// GET /admin/reps
// ─────────────────────────────────────────────
adminRouter.get("/reps", async (_req, res) => {
  const { data, error } = await supabase
    .from("reps")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// POST /admin/reps
// Auto-generates rep code: INITIALS-YEAR
// Collision example: JS-2026 exists → JS-2026-2
// ─────────────────────────────────────────────
const RepSchema = z.object({
  firstName:      z.string().min(1),
  lastName:       z.string().min(1),
  email:          z.string().email(),
  commissionRate: z.number().min(0).max(1), // e.g. 0.10 = 10%
});

adminRouter.post("/reps", async (req, res) => {
  const parsed = RepSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { firstName, lastName, email, commissionRate } = parsed.data;
  const year     = new Date().getFullYear();
  const initials = `${firstName[0]}${lastName[0]}`.toUpperCase();
  const baseCode = `${initials}-${year}`;

  // Find all codes starting with baseCode to handle collisions
  const { data: existing } = await supabase
    .from("reps")
    .select("code")
    .like("code", `${baseCode}%`);

  let code = baseCode;
  if (existing && existing.length > 0) {
    code = `${baseCode}-${existing.length + 1}`;
  }

  const { data, error } = await supabase
    .from("reps")
    .insert({
      first_name:      firstName,
      last_name:       lastName,
      email,
      commission_rate: commissionRate,
      code,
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
// GET /admin/commissions
// Optional filter: ?status=pending|approved|released|held_refund_review
// ─────────────────────────────────────────────
adminRouter.get("/commissions", async (req, res) => {
  const { status } = req.query;

  let query = supabase
    .from("commissions")
    .select(`
      *,
      reps   ( first_name, last_name, code ),
      bookings ( id, total_price )
    `)
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// PUT /admin/commissions/:id/status
// ─────────────────────────────────────────────
const CommissionStatusSchema = z.object({
  status: z.enum(["pending", "approved", "released", "reverted", "held_refund_review"]),
});

adminRouter.put("/commissions/:id/status", async (req, res) => {
  const parsed = CommissionStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("commissions")
    .select("id")
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Commission not found" });
    return;
  }

  const { data, error } = await supabase
    .from("commissions")
    .update({ status: parsed.data.status })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});
```

---

## Step 4 — Register admin route in src/index.ts

Add these two lines to `index.ts`:

```typescript
// Add import at top
import { adminRouter } from "./routes/admin";

// Add route (before the 404 fallback)
app.use("/admin", adminRouter);
```

Your routes section should now look like this:

```typescript
app.use("/health",            healthRouter);
app.use("/destinations",      destinationsRouter);
app.use("/programs",          programsRouter);
app.use("/applications",      applicationsRouter);
app.use("/dso-consultations", dsoConsultationsRouter);
app.use("/auth",              authRouter);
app.use("/admin",             adminRouter);   // ← NEW
```

Also update the startup log:

```typescript
app.listen(PORT, () => {
  console.log(`✅ River Dental API running on http://localhost:${PORT}`);
  console.log(`   Health:       http://localhost:${PORT}/health`);
  console.log(`   Destinations: http://localhost:${PORT}/destinations`);
  console.log(`   Programs:     http://localhost:${PORT}/programs`);
  console.log(`   Admin:        http://localhost:${PORT}/admin`);  // ← NEW
});
```

---

## ✅ Phase 3 Test Checklist

### Setup — get your tokens first

Run these two logins in Postman and save the tokens as collection variables:

**Get admin token → save as `{{admin_token}}`**
```
POST http://localhost:3001/auth/login
Content-Type: application/json

{ "email": "admin@riverdental.com", "password": "RiverAdmin2026!" }
```

**Get dentist token → save as `{{dentist_token}}`**
```
POST http://localhost:3001/auth/login
Content-Type: application/json

{ "email": "dentist@riverdental.com", "password": "RiverDentist2026!" }
```

Every test below uses `Authorization: Bearer {{admin_token}}` unless stated otherwise.

---

### GET /admin/stats

**Test 1 — Valid admin token**
```
GET http://localhost:3001/admin/stats
Authorization: Bearer {{admin_token}}
```
Expected: `200`
```json
{
  "totalLeads": 1,
  "activeBookings": 0,
  "pendingRefunds": 0,
  "totalRevenue": 0
}
```

**Test 2 — No token**
```
GET http://localhost:3001/admin/stats
```
Expected: `401` `{ "error": "Missing or invalid authorization header" }`

**Test 3 — Dentist token (wrong role)**
```
GET http://localhost:3001/admin/stats
Authorization: Bearer {{dentist_token}}
```
Expected: `403` `{ "error": "Forbidden. Required role: admin" }`

---

### GET /admin/leads

**Test 4 — No filters**
```
GET http://localhost:3001/admin/leads
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array of all leads, ordered newest first

**Test 5 — Filter by status**
```
GET http://localhost:3001/admin/leads?status=pending
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only leads where `status = "pending"`

**Test 6 — Filter by country**
```
GET http://localhost:3001/admin/leads?country=USA
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only leads from USA

**Test 7 — Filter by procedure**
```
GET http://localhost:3001/admin/leads?procedure=implants
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only leads with `procedure = "implants"`

**Test 8 — Filter by rep code**
```
GET http://localhost:3001/admin/leads?rep=JS-2026
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only leads with `rep_code = "JS-2026"` (empty array is fine if none seeded with that code)

**Test 9 — Limit results**
```
GET http://localhost:3001/admin/leads?limit=4
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array with max 4 items

**Test 10 — Combined filters**
```
GET http://localhost:3001/admin/leads?status=pending&country=USA
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only leads matching both filters

**Test 11 — No token**
```
GET http://localhost:3001/admin/leads
```
Expected: `401`

**Test 12 — Dentist token**
```
GET http://localhost:3001/admin/leads
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

### PUT /admin/leads/:id/status

> First, copy a real lead ID from the response of Test 4.

**Test 13 — Set status to approved**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `200` — lead object with `status: "approved"`

**Test 14 — Set status to declined**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "declined" }
```
Expected: `200` — lead object with `status: "declined"`

**Test 15 — Set status to in_discussion**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "in_discussion" }
```
Expected: `200`

**Test 16 — Invalid status value**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "banana" }
```
Expected: `400` `{ "error": "Invalid status", "details": { ... } }`

**Test 17 — Non-existent lead ID**
```
PUT http://localhost:3001/admin/leads/00000000-0000-0000-0000-000000000000/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `404` `{ "error": "Lead not found" }`

**Test 18 — No token**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Content-Type: application/json

{ "status": "approved" }
```
Expected: `401`

**Test 19 — Dentist token**
```
PUT http://localhost:3001/admin/leads/<real-id>/status
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `403`

---

### POST /admin/programs

> First, get a real destination ID:
> `GET http://localhost:3001/destinations` — copy an `id` from the response.

**Test 20 — Valid new program**
```
POST http://localhost:3001/admin/programs
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "title": "Advanced Bone Grafting",
  "destination_id": "<real-destination-id>",
  "duration_days": 4,
  "price": 3800,
  "case_minimum": 8,
  "description": "Advanced grafting techniques"
}
```
Expected: `201` — new program object with `id` and all fields

**Test 21 — Missing required field**
```
POST http://localhost:3001/admin/programs
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "destination_id": "<real-destination-id>",
  "duration_days": 4,
  "price": 3800,
  "case_minimum": 8
}
```
Expected: `400` — Zod error mentioning `title`

**Test 22 — Duplicate title**
```
POST http://localhost:3001/admin/programs
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "title": "Advanced Bone Grafting",
  "destination_id": "<real-destination-id>",
  "duration_days": 4,
  "price": 3800,
  "case_minimum": 8
}
```
Expected: `409` `{ "error": "A program with this title already exists" }`

**Test 23 — No token**
```
POST http://localhost:3001/admin/programs
Content-Type: application/json

{ "title": "Test", ... }
```
Expected: `401`

**Test 24 — Dentist token**
```
POST http://localhost:3001/admin/programs
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

### PUT /admin/programs/:id

> Use the program ID returned from Test 20.

**Test 25 — Valid partial update**
```
PUT http://localhost:3001/admin/programs/<program-id>
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "price": 4200 }
```
Expected: `200` — program object with updated `price: 4200`

**Test 26 — Non-existent program ID**
```
PUT http://localhost:3001/admin/programs/00000000-0000-0000-0000-000000000000
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "price": 4200 }
```
Expected: `404` `{ "error": "Program not found" }`

**Test 27 — Invalid field type**
```
PUT http://localhost:3001/admin/programs/<program-id>
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "price": "free" }
```
Expected: `400` — Zod validation error

**Test 28 — No token**
```
PUT http://localhost:3001/admin/programs/<program-id>
Content-Type: application/json

{ "price": 4200 }
```
Expected: `401`

---

### DELETE /admin/programs/:id

**Test 29 — Soft delete existing program**
```
DELETE http://localhost:3001/admin/programs/<program-id>
Authorization: Bearer {{admin_token}}
```
Expected: `200` `{ "ok": true, "deleted_at": "<timestamp>" }`

Verify in Supabase Table Editor: row still exists but `deleted_at` is now set.

**Test 30 — Delete already-deleted program**
```
DELETE http://localhost:3001/admin/programs/<same-program-id>
Authorization: Bearer {{admin_token}}
```
Expected: `409` `{ "error": "Program is already deleted" }`

**Test 31 — Non-existent program ID**
```
DELETE http://localhost:3001/admin/programs/00000000-0000-0000-0000-000000000000
Authorization: Bearer {{admin_token}}
```
Expected: `404` `{ "error": "Program not found" }`

**Test 32 — No token**
```
DELETE http://localhost:3001/admin/programs/<program-id>
```
Expected: `401`

---

### GET /admin/reps

**Test 33 — Valid admin token**
```
GET http://localhost:3001/admin/reps
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array including the seeded `JS-2026` rep

**Test 34 — No token**
```
GET http://localhost:3001/admin/reps
```
Expected: `401`

**Test 35 — Dentist token**
```
GET http://localhost:3001/admin/reps
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

### POST /admin/reps

**Test 36 — New rep, no code collision**
```
POST http://localhost:3001/admin/reps
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "firstName": "Tom",
  "lastName": "Wilson",
  "email": "tom@example.com",
  "commissionRate": 0.08
}
```
Expected: `201` — rep object with `code: "TW-2026"`

**Test 37 — Same initials as existing rep (collision)**
```
POST http://localhost:3001/admin/reps
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "firstName": "Jane",
  "lastName": "Smith",
  "email": "jane2@example.com",
  "commissionRate": 0.10
}
```
Expected: `201` — rep object with `code: "JS-2026-2"` (not `JS-2026`)

**Test 38 — Missing required field**
```
POST http://localhost:3001/admin/reps
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{
  "firstName": "Jane",
  "commissionRate": 0.10
}
```
Expected: `400` — Zod error mentioning `lastName` and `email`

**Test 39 — No token**
```
POST http://localhost:3001/admin/reps
```
Expected: `401`

**Test 40 — Dentist token**
```
POST http://localhost:3001/admin/reps
Authorization: Bearer {{dentist_token}}
```
Expected: `403`

---

### GET /admin/commissions

**Test 41 — No filter**
```
GET http://localhost:3001/admin/commissions
Authorization: Bearer {{admin_token}}
```
Expected: `200` — array (may be empty if no commissions seeded yet)

**Test 42 — Filter by status=pending**
```
GET http://localhost:3001/admin/commissions?status=pending
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only commissions with `status = "pending"`

**Test 43 — Filter by status=held_refund_review**
```
GET http://localhost:3001/admin/commissions?status=held_refund_review
Authorization: Bearer {{admin_token}}
```
Expected: `200` — only held commissions (empty array is fine)

**Test 44 — No token**
```
GET http://localhost:3001/admin/commissions
```
Expected: `401`

---

### PUT /admin/commissions/:id/status

> Skip Tests 45–51 if your commissions table is empty — seed a row first:
> ```sql
> INSERT INTO commissions (rep_id, booking_id, amount, status)
> SELECT r.id, NULL, 450.00, 'pending'
> FROM reps r WHERE r.code = 'JS-2026' LIMIT 1;
> ```
> Then copy the commission `id` from `GET /admin/commissions`.

**Test 45 — Set to approved**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `200` — commission with `status: "approved"`

**Test 46 — Set to released**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "released" }
```
Expected: `200`

**Test 47 — Set to reverted**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "reverted" }
```
Expected: `200`

**Test 48 — Invalid status**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "banana" }
```
Expected: `400` `{ "error": "Invalid status", "details": { ... } }`

**Test 49 — Non-existent commission ID**
```
PUT http://localhost:3001/admin/commissions/00000000-0000-0000-0000-000000000000/status
Authorization: Bearer {{admin_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `404` `{ "error": "Commission not found" }`

**Test 50 — No token**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Content-Type: application/json

{ "status": "approved" }
```
Expected: `401`

**Test 51 — Dentist token**
```
PUT http://localhost:3001/admin/commissions/<commission-id>/status
Authorization: Bearer {{dentist_token}}
Content-Type: application/json

{ "status": "approved" }
```
Expected: `403`

---

## Common Issues

| Problem | Fix |
|---|---|
| `column "status" does not exist` | Run the ALTER TABLE statements from Step 1 |
| `column "deleted_at" does not exist` | Run `ALTER TABLE programs ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ` |
| `GET /admin/commissions` returns join error | Check `reps` and `bookings` foreign keys exist on `commissions` table |
| 403 on all routes even with admin token | Check `users` table — confirm `role = 'admin'` for that user |
| Rep code collision not working | Confirm the `like` query matches — check `code` column exists in `reps` |
| `POST /admin/programs` 500 error | Confirm `destination_id` is a valid UUID from your `destinations` table |
