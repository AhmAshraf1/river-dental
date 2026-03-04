# Phase 1 — Public API

## Goal
4 working endpoints, Apply form submits to the DB, confirmation emails sent.

---

## New files to create
```
server/src/routes/
├── destinations.ts      ← GET /destinations
├── programs.ts          ← GET /programs
├── applications.ts      ← POST /applications
└── dsoConsultations.ts  ← POST /dso-consultations
```

---

## Step 1 — src/routes/destinations.ts

```typescript
import { Router } from "express";
import { supabase } from "../lib/supabase";

export const destinationsRouter = Router();

// GET /destinations
destinationsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("destinations")
    .select("*")
    .eq("is_active", true)
    .order("country");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});
```

---

## Step 2 — src/routes/programs.ts

```typescript
import { Router } from "express";
import { supabase } from "../lib/supabase";

export const programsRouter = Router();

// GET /programs
programsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("programs")
    .select(`
      *,
      destinations (
        id,
        city,
        country,
        flag
      )
    `)
    .eq("is_active", true)
    .order("price");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json(data);
});

// GET /programs/:id
programsRouter.get("/:id", async (req, res) => {
  const { data, error } = await supabase
    .from("programs")
    .select(`
      *,
      destinations (
        id,
        city,
        country,
        flag,
        image_url
      )
    `)
    .eq("id", req.params.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Program not found" });
    return;
  }

  res.json(data);
});
```

---

## Step 3 — Email templates helper

Add this to `src/lib/email.ts` below the existing `sendEmail` function:

```typescript
// ── Templates ──────────────────────────────

export const templates = {

  applicationReceived: (firstName: string, procedure: string) => ({
    subject: "Your River Dental Application — Received",
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">Hi Dr. ${firstName},</h2>
        <p style="color:#4B5563;line-height:1.7;">
          Your application for <strong>${procedure}</strong> has been received successfully.
        </p>
        <p style="color:#4B5563;line-height:1.7;">
          Our clinical team reviews all applications within <strong>48 hours</strong>.
          You'll receive a follow-up at this email address with next steps.
        </p>
        <div style="background:#F5F7FA;border-radius:12px;padding:20px;margin:24px 0;">
          <p style="margin:0;font-size:13px;color:#9CA3AF;">What happens next</p>
          <ol style="color:#374151;font-size:14px;line-height:2;">
            <li>Clinical team reviews your application (48hrs)</li>
            <li>You receive a program proposal by email</li>
            <li>Upon approval — payment & portal access instructions</li>
          </ol>
        </div>
        <p style="color:#9CA3AF;font-size:12px;">— River Dental Education Team</p>
      </div>
    `,
  }),

  adminNewLead: (data: {
    name: string;
    email: string;
    procedure: string;
    destination: string;
    experience: string;
    type: string;
    funded: string;
    budget?: number;
    currency?: string;
    repCode?: string;
  }) => ({
    subject: `New Application — ${data.name} | ${data.procedure}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New Application Received</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${Object.entries(data).map(([k, v]) => v ? `
            <tr style="border-bottom:1px solid #F3F4F6;">
              <td style="padding:8px 0;color:#9CA3AF;width:140px;">${k}</td>
              <td style="padding:8px 0;color:#0A1628;font-weight:500;">${v}</td>
            </tr>` : "").join("")}
        </table>
        <a href="${process.env.CLIENT_URL}/admin/leads"
           style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          Review in Admin Panel →
        </a>
      </div>
    `,
  }),

  dsoConsultationReceived: (orgName: string, contactName: string) => ({
    subject: `New DSO Consultation Request — ${orgName}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">New DSO Consultation</h2>
        <p style="color:#4B5563;">
          <strong>${contactName}</strong> from <strong>${orgName}</strong> has submitted a consultation request.
        </p>
        <a href="${process.env.CLIENT_URL}/admin/leads"
           style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1A3A6B;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
          View in Admin Panel →
        </a>
      </div>
    `,
  }),

};
```

---

## Step 4 — src/routes/applications.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";

export const applicationsRouter = Router();

// ── Validation schema (mirrors Apply.tsx FormData) ──
const ApplicationSchema = z.object({
  firstName:         z.string().min(1, "First name required"),
  lastName:          z.string().min(1, "Last name required"),
  email:             z.string().email("Valid email required"),
  phone:             z.string().optional(),
  country:           z.string().min(1, "Country required"),
  state:             z.string().optional(),
  type:              z.enum(["Dentist", "DSO"]),
  dsoName:           z.string().optional(),
  associateCount:    z.string().optional(),
  experience:        z.string().min(1, "Experience level required"),
  procedureInterest: z.string().min(1, "Procedure interest required"),
  caseDescription:   z.string().optional(),
  destination:       z.string().optional(),
  dateStart:         z.string().optional(),
  dateEnd:           z.string().optional(),
  funded:            z.enum(["Self-funded", "Employer-funded"]).optional(),
  budget:            z.coerce.number().positive().optional(),
  currency:          z.string().default("USD"),
  additionalNotes:   z.string().optional(),
  repCode:           z.string().optional(), // from ?ref= query param
});

// POST /applications
applicationsRouter.post("/", async (req, res) => {
  // 1. Merge body with optional ?ref= query param
  const payload = {
    ...req.body,
    repCode: req.body.repCode || req.query.ref,
  };

  // 2. Validate
  const parsed = ApplicationSchema.safeParse(payload);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  // 3. Resolve rep if code present
  let repId: string | null = null;
  if (d.repCode) {
    const { data: rep } = await supabase
      .from("reps")
      .select("id")
      .eq("code", d.repCode.toUpperCase())
      .single();
    repId = rep?.id ?? null;
  }

  // 4. Insert application
  const { data: app, error } = await supabase
    .from("applications")
    .insert({
      first_name:         d.firstName,
      last_name:          d.lastName,
      email:              d.email.toLowerCase(),
      phone:              d.phone ?? null,
      country:            d.country,
      state:              d.state ?? null,
      type:               d.type.toLowerCase() as "dentist" | "dso",
      experience:         d.experience,
      procedure_interest: d.procedureInterest,
      case_description:   d.caseDescription ?? null,
      destination:        d.destination ?? null,
      date_start:         d.dateStart
                            ? new Date(d.dateStart).toISOString().split("T")[0]
                            : null,
      date_end:           d.dateEnd
                            ? new Date(d.dateEnd).toISOString().split("T")[0]
                            : null,
      funded:             d.funded === "Self-funded" ? "self_funded"
                            : d.funded === "Employer-funded" ? "employer_funded"
                            : null,
      budget:             d.budget ?? null,
      currency:           d.currency,
      additional_notes:   d.additionalNotes ?? null,
      rep_id:             repId,
      rep_code:           d.repCode ?? null,
      status:             "pending_review",
    })
    .select()
    .single();

  if (error) {
    console.error("[applications] insert error:", error);
    res.status(500).json({ error: "Failed to save application" });
    return;
  }

  // 5. Increment rep lead count (fire and forget)
  if (repId) {
    supabase.rpc("increment_rep_leads", { p_rep_id: repId }).then();
  }

  // 6. Send emails (non-blocking — don't fail the request if email fails)
  const applicantEmail = templates.applicationReceived(d.firstName, d.procedureInterest);
  const adminEmail     = templates.adminNewLead({
    name:        `${d.firstName} ${d.lastName}`,
    email:       d.email,
    procedure:   d.procedureInterest,
    destination: d.destination ?? "No preference",
    experience:  d.experience,
    type:        d.type,
    funded:      d.funded ?? "Not specified",
    budget:      d.budget,
    currency:    d.currency,
    repCode:     d.repCode,
  });

  await Promise.all([
    sendEmail({ to: d.email,                           ...applicantEmail }),
    sendEmail({ to: process.env.ADMIN_EMAIL ?? "",     ...adminEmail     }),
  ]);

  // 7. Return the new application id
  res.status(201).json({ id: app.id, status: "pending_review" });
});
```

---

## Step 5 — src/routes/dsoConsultations.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";

export const dsoConsultationsRouter = Router();

const DSOConsultationSchema = z.object({
  orgName:              z.string().min(1, "Organization name required"),
  contactName:          z.string().min(1, "Contact name required"),
  contactRole:          z.string().optional(),
  email:                z.string().email("Valid email required"),
  phone:                z.string().optional(),
  locationCount:        z.coerce.number().optional(),
  associateCount:       z.string().optional(),
  specialtyFocus:       z.string().optional(),
  currentTraining:      z.string().optional(),
  trainingGoal:         z.string().optional(),
  timeline:             z.string().optional(),
  budget:               z.string().optional(),
  preferredDestination: z.string().optional(),
  additionalNotes:      z.string().optional(),
});

// POST /dso-consultations
dsoConsultationsRouter.post("/", async (req, res) => {
  const parsed = DSOConsultationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  const { data: consult, error } = await supabase
    .from("dso_consultations")
    .insert({
      org_name:              d.orgName,
      contact_name:          d.contactName,
      contact_role:          d.contactRole ?? null,
      email:                 d.email.toLowerCase(),
      phone:                 d.phone ?? null,
      location_count:        d.locationCount ?? null,
      associate_count:       d.associateCount ?? null,
      specialty_focus:       d.specialtyFocus ?? null,
      current_training:      d.currentTraining ?? null,
      training_goal:         d.trainingGoal ?? null,
      timeline:              d.timeline ?? null,
      budget:                d.budget ?? null,
      preferred_destination: d.preferredDestination ?? null,
      additional_notes:      d.additionalNotes ?? null,
    })
    .select()
    .single();

  if (error) {
    console.error("[dso-consultations] insert error:", error);
    res.status(500).json({ error: "Failed to save consultation request" });
    return;
  }

  // Notify admin
  const adminEmail = templates.dsoConsultationReceived(d.orgName, d.contactName);
  await sendEmail({ to: process.env.ADMIN_EMAIL ?? "", ...adminEmail });

  res.status(201).json({ id: consult.id });
});
```

---

## Step 6 — Add the increment_rep_leads function to Supabase

Run this in the Supabase SQL Editor:

```sql
CREATE OR REPLACE FUNCTION increment_rep_leads(p_rep_id UUID)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE reps
  SET leads_count = leads_count + 1
  WHERE id = p_rep_id;
END;
$$;
```

---

## Step 7 — Register all routes in src/index.ts

Replace your current `src/index.ts` with:

```typescript
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { healthRouter }           from "./routes/health";
import { destinationsRouter }     from "./routes/destinations";
import { programsRouter }         from "./routes/programs";
import { applicationsRouter }     from "./routes/applications";
import { dsoConsultationsRouter } from "./routes/dsoConsultations";

dotenv.config();

const app  = express();
const PORT = process.env.PORT ?? 3001;

// ── Middleware ──
app.use(cors({
  origin:      process.env.CLIENT_URL ?? "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());

// ── Routes ──
app.use("/health",            healthRouter);
app.use("/destinations",      destinationsRouter);
app.use("/programs",          programsRouter);
app.use("/applications",      applicationsRouter);
app.use("/dso-consultations", dsoConsultationsRouter);

// ── 404 fallback ──
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ── Global error handler ──
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Unhandled error]", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`✅ River Dental API running on http://localhost:${PORT}`);
  console.log(`   Health:       http://localhost:${PORT}/health`);
  console.log(`   Destinations: http://localhost:${PORT}/destinations`);
  console.log(`   Programs:     http://localhost:${PORT}/programs`);
});
```

---

## Step 8 — Wire Apply.tsx to the API

In your frontend, open `Apply.tsx` and replace the `handleSubmit` function:

```typescript
// Add at top of Apply.tsx
const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

// Replace the existing handleSubmit function
const handleSubmit = async () => {
  setSubmitting(true);
  setSubmitError(null);

  try {
    const res = await fetch(`${API}/applications`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(form),
    });

    const data = await res.json();

    if (!res.ok) {
      setSubmitError(data.error ?? "Something went wrong. Please try again.");
      return;
    }

    setSubmitted(true);

  } catch {
    setSubmitError("Network error. Please check your connection and try again.");
  } finally {
    setSubmitting(false);
  }
};
```

Also add two new state variables at the top of the component alongside existing state:

```typescript
const [submitting,   setSubmitting]   = useState(false);
const [submitError,  setSubmitError]  = useState<string | null>(null);
```

Update the Submit button (step 4 navigation) to show loading state:

```typescript
// Replace the existing submit button
<button
  onClick={handleSubmit}
  disabled={submitting}
  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
  style={{ background: submitting ? "#9CA3AF" : "#16A34A", color: "white" }}
>
  {submitting ? "Submitting..." : "Submit Application"}
  {!submitting && <CheckCircle2 size={14} />}
</button>
```

Add error display just above the navigation div (before the `flex justify-between mt-8` div):

```typescript
{submitError && (
  <div className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
    {submitError}
  </div>
)}
```

---

## Step 9 — Wire ForDSOsApply.tsx to the API

In `ForDSOsApply.tsx` replace the submit button's `onClick`:

```typescript
// Add at top
const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

// Add state
const [submitting,  setSubmitting]  = useState(false);
const [submitError, setSubmitError] = useState<string | null>(null);

// Replace onClick={() => setSubmitted(true)} on the submit button:
const handleDSOSubmit = async () => {
  setSubmitting(true);
  setSubmitError(null);

  try {
    const res = await fetch(`${API}/dso-consultations`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(form),
    });

    const data = await res.json();

    if (!res.ok) {
      setSubmitError(data.error ?? "Something went wrong.");
      return;
    }

    setSubmitted(true);

  } catch {
    setSubmitError("Network error. Please try again.");
  } finally {
    setSubmitting(false);
  }
};
```

Update the submit button:

```typescript
<button
  onClick={handleDSOSubmit}
  disabled={submitting}
  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
  style={{ background: submitting ? "#9CA3AF" : "#16A34A", color: "white" }}
>
  {submitting ? "Submitting..." : "Submit Request"}
  {!submitting && <CheckCircle2 size={14} />}
</button>
```

---

## Step 10 — Add VITE_API_URL to frontend .env

In your frontend root, create or update `.env`:

```env
VITE_API_URL=http://localhost:3001
```

---

## ✅ Phase 1 Test Checklist

Run the server (`npm run dev`) and test each in order:

**1. Destinations endpoint**
```
GET http://localhost:3001/destinations
```
Expected: JSON array of 5 destination objects, each with `id`, `city`, `country`, `flag`, `image_url`

**2. Programs endpoint**
```
GET http://localhost:3001/programs
```
Expected: JSON array of 5 program objects, each with a nested `destinations` object showing `city` and `country`

**3. Single program**
```
GET http://localhost:3001/programs/<any-id-from-step-2>
```
Expected: single program object

**4. Submit a valid application**
```
POST http://localhost:3001/applications
Content-Type: application/json

{
  "firstName": "Test",
  "lastName": "Doctor",
  "email": "test@example.com",
  "country": "USA",
  "type": "Dentist",
  "experience": "General Dentist (2–5 years)",
  "procedureInterest": "Implantology",
  "funded": "Self-funded",
  "currency": "USD"
}
```
Expected: `{ "id": "uuid...", "status": "pending_review" }`

**5. Verify in Supabase**
- Open Table Editor → `applications`
- Confirm the test row exists with all fields populated correctly

**6. Validation rejects bad data**
```
POST http://localhost:3001/applications
Content-Type: application/json

{ "firstName": "Test" }
```
Expected: `400` with `{ "error": "Validation failed", "details": {...} }`

**7. Apply form in the browser**
- Go to `http://localhost:5173/apply`
- Fill out all 5 steps and submit
- Should show the success screen
- Check Supabase `applications` table for the new row

**8. DSO consultation form**
- Go to `http://localhost:5173/for-dsos`
- Click "Book a DSO Consultation"
- Fill and submit
- Check Supabase `dso_consultations` table for the new row

---

## Common Issues

| Problem | Fix |
|---|---|
| CORS error in browser | Confirm `VITE_API_URL` in frontend `.env` matches exactly `http://localhost:3001` |
| `increment_rep_leads` error in logs | Run the SQL function from Step 6 in Supabase |
| Email not arriving | Expected for now — Resend needs a verified domain for real delivery. Check Resend dashboard logs to confirm it attempted sending |
| `relation "applications" does not exist` | Schema wasn't run — go back to Phase 0 Step 2 |
| 400 on valid data | `console.log(req.body)` in the route to see what's actually arriving |
