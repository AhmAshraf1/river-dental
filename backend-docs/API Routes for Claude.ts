// server/src/routes/index.ts
// All routes mapped to the frontend pages

// ─────────────────────────────────────────
// AUTH  (Supabase handles JWT, we just verify)
// ─────────────────────────────────────────
// POST /auth/register          → create user + profile row
// POST /auth/login             → supabase.auth.signInWithPassword
// POST /auth/logout
// GET  /auth/me                → return user + role

// ─────────────────────────────────────────
// APPLICATIONS  (Apply.tsx)
// ─────────────────────────────────────────
// POST /applications           → insert row, email team + applicant
// GET  /applications/:id       → applicant sees own

// ─────────────────────────────────────────
// DSO CONSULTATIONS  (ForDSOsApply.tsx)
// ─────────────────────────────────────────
// POST /dso-consultations      → insert + notify sales team

// ─────────────────────────────────────────
// PROGRAMS  (AdminPrograms.tsx + public pages)
// ─────────────────────────────────────────
// GET  /programs               → list active (public)
// GET  /programs/:id
// POST /programs               → admin only
// PUT  /programs/:id           → admin only
// DELETE /programs/:id         → admin only (soft delete)

// ─────────────────────────────────────────
// DESTINATIONS  (Destinations.tsx)
// ─────────────────────────────────────────
// GET  /destinations           → public
// POST /destinations           → admin only
// PUT  /destinations/:id       → admin only

// ─────────────────────────────────────────
// BOOKINGS  (DentistDashboard.tsx)
// ─────────────────────────────────────────
// GET  /bookings/me            → dentist: own booking
// GET  /bookings/:id           → admin / dentist (own)
// POST /bookings               → admin creates after approval
// PUT  /bookings/:id/status    → admin updates status
// GET  /bookings/:id/checklist
// PUT  /bookings/:id/checklist/:itemId  → dentist ticks item

// ─────────────────────────────────────────
// PAYMENTS  (DentistDashboard → payment tab)
// ─────────────────────────────────────────
// POST /payments/deposit       → Stripe/manual — mark deposit paid
// POST /payments/balance       → mark balance paid
// GET  /payments/booking/:id   → payment summary

// ─────────────────────────────────────────
// MATERIALS  (DentistDashboard → materials tab)
// ─────────────────────────────────────────
// GET  /materials/booking/:id  → list (released only for dentist)
// PUT  /materials/:id/release  → admin releases a file
// POST /materials              → admin uploads (signed Supabase URL)

// ─────────────────────────────────────────
// CASE LOGS  (AdminCases.tsx + RecordCaseLogModal.tsx)   — clinic role retired Dec 2026
// ─────────────────────────────────────────
// GET  /case-logs/eligible-bookings → admin: bookings with no case log yet
// POST /case-logs              → admin records the instructor-reported log
//                                 body: { booking_id, actual_cases, case_types[], reported_by, notes? }
// GET  /case-logs              → admin only (?status= validated)
// PUT  /case-logs/:id/confirm  → admin confirms
// PUT  /case-logs/:id/flag     → admin flags for refund

// ─────────────────────────────────────────
// REFUNDS  (AdminRefunds.tsx)
// ─────────────────────────────────────────
// GET  /refunds                → admin only
// GET  /refunds/:id
// PUT  /refunds/:id/decide     → body: { decision: 'full'|'partial'|'none', note }

// ─────────────────────────────────────────
// COMMISSIONS  (AdminCommissions.tsx)
// ─────────────────────────────────────────
// GET  /commissions            → admin
// PUT  /commissions/:id/status → body: { status: 'approved'|'pending'|... }
// POST /commissions            → admin creates manually

// ─────────────────────────────────────────
// REPS  (AdminReps.tsx)
// ─────────────────────────────────────────
// GET  /reps                   → admin
// POST /reps                   → admin: generate code auto
// PUT  /reps/:id
// GET  /reps/:code/track       → UTM landing: store rep_code in session

// ─────────────────────────────────────────
// LEADS / ADMIN  (AdminLeads.tsx, AdminOverview.tsx)
// ─────────────────────────────────────────
// GET  /admin/leads            → filterable: country, procedure, rep, status
// PUT  /admin/leads/:id/status → { status }
// GET  /admin/stats            → KPI counts for overview

// ─────────────────────────────────────────
// COHORTS  (DSODashboard.tsx)
// ─────────────────────────────────────────
// GET  /cohorts/dso/:dsoId     → DSO sees own cohorts
// GET  /cohorts/:id
// GET  /cohorts/:id/report     → generate/download PDF

// ─────────────────────────────────────────
// CERTIFICATES  (DentistDashboard → report tab)
// ─────────────────────────────────────────
// GET  /certificates/booking/:id   → dentist: own cert
// POST /certificates               → admin issues after case confirmed
// GET  /certificates/:id/pdf       → streams PDF from storage

// ─────────────────────────────────────────
// NOTIFICATIONS / EMAIL
// ─────────────────────────────────────────
// Internal service — not exposed publicly
// Triggered by: application submit, booking create,
//   case log submit, refund decision, cert issued


// ═══════════════════════════════════════════
// EXAMPLE IMPLEMENTATION: POST /applications
// ═══════════════════════════════════════════
import { Router, Request, Response } from "express";
import { supabase } from "../lib/supabase";
import { sendEmail } from "../lib/email";
import { z } from "zod";

export const applicationsRouter = Router();

const ApplicationSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  country: z.string().min(1),
  state: z.string().optional(),
  type: z.enum(["Dentist", "DSO"]),
  dsoName: z.string().optional(),
  associateCount: z.string().optional(),
  experience: z.string().min(1),
  procedureInterest: z.string().min(1),
  caseDescription: z.string().optional(),
  destination: z.string().optional(),
  dateStart: z.string().optional(),
  dateEnd: z.string().optional(),
  funded: z.enum(["Self-funded", "Employer-funded"]).optional(),
  budget: z.coerce.number().optional(),
  currency: z.string().default("USD"),
  additionalNotes: z.string().optional(),
  repCode: z.string().optional(),       // from UTM / session
});

applicationsRouter.post("/", async (req: Request, res: Response) => {
  const parsed = ApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const d = parsed.data;

  // 1. Resolve rep if code present
  let repId: string | null = null;
  if (d.repCode) {
    const { data: rep } = await supabase
      .from("reps")
      .select("id")
      .eq("code", d.repCode)
      .single();
    repId = rep?.id ?? null;
  }

  // 2. Insert application
  const { data: app, error } = await supabase
    .from("applications")
    .insert({
      first_name: d.firstName,
      last_name: d.lastName,
      email: d.email,
      phone: d.phone,
      country: d.country,
      state: d.state,
      type: d.type.toLowerCase(),
      experience: d.experience,
      procedure_interest: d.procedureInterest,
      case_description: d.caseDescription,
      destination: d.destination,
      date_start: d.dateStart ? new Date(d.dateStart).toISOString().split("T")[0] : null,
      date_end: d.dateEnd ? new Date(d.dateEnd).toISOString().split("T")[0] : null,
      funded: d.funded === "Self-funded" ? "self_funded" : "employer_funded",
      budget: d.budget,
      currency: d.currency,
      additional_notes: d.additionalNotes,
      rep_id: repId,
      rep_code: d.repCode,
      status: "pending_review",
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });

  // 3. Increment rep lead count
  if (repId) {
    await supabase.rpc("increment_rep_leads", { rep_id: repId });
  }

  // 4. Send emails (non-blocking)
  await Promise.all([
    sendEmail({
      to: d.email,
      subject: "Your River Dental Application",
      template: "application_received",
      data: { firstName: d.firstName, procedure: d.procedureInterest },
    }),
    sendEmail({
      to: process.env.ADMIN_EMAIL!,
      subject: `New Application — ${d.firstName} ${d.lastName}`,
      template: "admin_new_lead",
      data: { app },
    }),
  ]);

  return res.status(201).json({ id: app.id });
});


// ═════════════════════════════════════════
// EXAMPLE: PUT /refunds/:id/decide
// ═════════════════════════════════════════
export const refundsRouter = Router();

refundsRouter.put("/:id/decide", async (req, res) => {
  // requireRole("admin") middleware should guard this
  const { decision, note } = req.body as {
    decision: "full" | "partial" | "none";
    note?: string;
  };
  const { id } = req.params;

  const { data: refund } = await supabase
    .from("refunds")
    .select("*, bookings(total_price)")
    .eq("id", id)
    .single();

  if (!refund) return res.status(404).json({ error: "Not found" });

  const pct = (refund.expected_cases - refund.actual_cases) / refund.expected_cases;
  const refundAmount =
    decision === "full" ? refund.paid_amount
    : decision === "partial" ? Math.round(refund.paid_amount * pct)
    : 0;

  const statusMap = {
    full: "resolved_full",
    partial: "resolved_partial",
    none: "resolved_no_refund",
  } as const;

  await supabase
    .from("refunds")
    .update({
      status: statusMap[decision],
      decision,
      resolution_note: note,
      refund_amount: refundAmount,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", id);

  // Update booking payment status
  if (decision !== "none") {
    await supabase
      .from("bookings")
      .update({ payment_status: decision === "full" ? "refunded" : "partial_refund" })
      .eq("id", refund.booking_id);
  }

  // Hold any related commission
  await supabase
    .from("commissions")
    .update({ status: decision === "none" ? "approved" : "held_refund_review" })
    .eq("booking_id", refund.booking_id);

  // Email dentist
  await sendEmail({
    to: refund.dentist_email,
    subject: "Update on your River Dental refund",
    template: "refund_decision",
    data: { decision, refundAmount },
  });

  return res.json({ ok: true, refundAmount });
});
