import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { keepAlive } from "../lib/keepAlive";
import { issueCertificate, createPendingCertificate, CERT_AUTO_GENERATE } from "../lib/issueCertificate";

export const caseLogsRouter = Router();

caseLogsRouter.use(authenticate as any);

// ─────────────────────────────────────────────
// GET /case-logs/eligible-bookings   (admin)
// Bookings that can still receive a case log (none recorded yet).
// ─────────────────────────────────────────────
caseLogsRouter.get("/eligible-bookings", requireRole("admin") as any, async (_req: AuthRequest, res) => {
  const { data: bookings, error: bErr } = await supabase
    .from("bookings")
    .select(`
      id, program_title, destination, clinic, instructor, dates,
      minimum_cases, expected_cases, case_types,
      users ( first_name, last_name, email )
    `)
    .in("status", ["booked", "active", "completed"])
    .order("created_at", { ascending: false });

  if (bErr) { res.status(500).json({ error: bErr.message }); return; }
  if (!bookings || bookings.length === 0) { res.json([]); return; }

  const { data: existingLogs } = await supabase
    .from("case_logs")
    .select("booking_id")
    .in("booking_id", bookings.map(b => b.id));
  const logged = new Set((existingLogs ?? []).map(l => l.booking_id));

  res.json(
    bookings
      .filter(b => !logged.has(b.id))
      .map(b => {
        const dentist: any = Array.isArray(b.users) ? b.users[0] : b.users;
        return {
          bookingId:     b.id,
          programTitle:  b.program_title,
          destination:   b.destination,
          clinic:        b.clinic,
          instructor:    b.instructor,
          dates:         b.dates,
          minimumCases:  b.minimum_cases,
          expectedCases: b.expected_cases,
          caseTypes:     b.case_types ?? [],
          dentistName:   dentist ? `Dr. ${dentist.first_name ?? ""} ${dentist.last_name ?? ""}`.trim() : "Unknown",
          dentistEmail:  dentist?.email ?? null,
        };
      })
  );
});

// ─────────────────────────────────────────────
// POST /case-logs   (admin records the instructor's report)
// ─────────────────────────────────────────────
const CaseLogSchema = z.object({
  booking_id:   z.string().uuid(),
  actual_cases: z.number().int().min(0).max(500),
  case_types:   z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  reported_by:  z.string().trim().min(1).max(120),
  notes:        z.string().trim().max(2000).optional(),
}).strict();

caseLogsRouter.post("/", requireRole("admin") as any, async (req: AuthRequest, res) => {
  const parsed = CaseLogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: booking } = await supabase
    .from("bookings")
    .select("id, user_id, status, program_title, destination, instructor, minimum_cases, expected_cases")
    .eq("id", parsed.data.booking_id)
    .single();

  if (!booking) { res.status(404).json({ error: "Booking not found" }); return; }
  if (!["booked", "active", "completed"].includes(booking.status)) {
    res.status(409).json({ error: "A case log can only be recorded for a booked, active or completed booking." });
    return;
  }

  const { data: duplicate } = await supabase
    .from("case_logs")
    .select("id")
    .eq("booking_id", parsed.data.booking_id)
    .maybeSingle();
  if (duplicate) {
    res.status(409).json({ error: "A case log has already been recorded for this booking." });
    return;
  }

  const trail = `Reported by: ${parsed.data.reported_by} · Recorded by admin`;
  const notes = parsed.data.notes ? `${trail}\n${parsed.data.notes}` : trail;

  const { data, error } = await supabase
    .from("case_logs")
    .insert({
      booking_id:     booking.id,
      user_id:        booking.user_id,
      program_title:  booking.program_title,
      destination:    booking.destination,
      instructor:     booking.instructor ?? parsed.data.reported_by,
      expected_cases: booking.expected_cases || booking.minimum_cases || 1,
      actual_cases:   parsed.data.actual_cases,
      case_types:     parsed.data.case_types,
      notes,
      submitted_at:   new Date().toISOString(),
      status:         "instructor_submitted",
      refund_flag:    false,
    })
    .select()
    .single();

  if (error) { res.status(500).json({ error: error.message }); return; }
  res.status(201).json(data);
});

// ─────────────────────────────────────────────
// GET /case-logs   (admin)
// ─────────────────────────────────────────────
const StatusQuery = z.enum(["awaiting_submission", "instructor_submitted", "admin_confirmed", "refund_flagged"]);

caseLogsRouter.get("/", requireRole("admin") as any, async (req: AuthRequest, res) => {
  const statusParsed = req.query.status === undefined ? null : StatusQuery.safeParse(req.query.status);
  if (statusParsed && !statusParsed.success) {
    res.status(400).json({ error: "Invalid status filter" });
    return;
  }

  let query = supabase
    .from("case_logs")
    .select(`*, users ( first_name, last_name, email )`)
    .order("created_at", { ascending: false });

  if (statusParsed?.success) query = query.eq("status", statusParsed.data);

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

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

  // Auto-issue certificate only after the confirmation succeeded (non-blocking)
  if (log.booking_id) {
    const work = CERT_AUTO_GENERATE()
      ? issueCertificate(log.booking_id, log.id)
      : createPendingCertificate(log.booking_id, log.id);
    keepAlive(work)
      .then(() => console.log(`[cert] ${CERT_AUTO_GENERATE() ? "Auto-issued" : "Pending record created"} for booking ${log.booking_id}`))
      .catch(err => console.error("[cert] Auto-issue failed (non-blocking):", err.message));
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