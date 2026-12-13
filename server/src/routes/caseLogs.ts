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
// GET /case-logs/clinic-bookings
// Clinic portal: returns the bookings this clinic user
// has been assigned to submit case logs for.
// Looks up bookings where instructor matches the user's name.
// ─────────────────────────────────────────────
caseLogsRouter.get("/clinic-bookings", requireRole("clinic") as any, async (req: AuthRequest, res) => {
  // Get the clinic user's name to match against booking.instructor
  const { data: user } = await supabase
    .from("users")
    .select("first_name, last_name")
    .eq("id", req.user!.id)
    .single();

  if (!user) { res.status(404).json({ error: "User not found" }); return; }

  const instructorName = `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim();

  // Find bookings where this user is the instructor
  // Also include bookings that already have a case log submitted
  const { data: bookings, error: bErr } = await supabase
    .from("bookings")
    .select(`
      id,
      program_title,
      destination,
      clinic,
      instructor,
      dates,
      minimum_cases,
      expected_cases,
      case_types,
      users ( first_name, last_name, email )
    `)
    .ilike("instructor", `%${instructorName}%`)
    .in("status", ["active", "booked", "completed"]);

  if (bErr) { res.status(500).json({ error: bErr.message }); return; }

  if (!bookings || bookings.length === 0) {
    res.json([]);
    return;
  }

  // For each booking, check if a case log was already submitted
  const bookingIds = bookings.map(b => b.id);
  const { data: existingLogs } = await supabase
    .from("case_logs")
    .select("booking_id, status, actual_cases, submitted_at")
    .in("booking_id", bookingIds);

  const logMap = new Map(
    (existingLogs ?? []).map(l => [l.booking_id, l])
  );

  const shaped = bookings.map(b => {
    const dentist = Array.isArray(b.users) ? b.users[0] : b.users;
    const existingLog = logMap.get(b.id);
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
      dentistName:   dentist
        ? `Dr. ${dentist.first_name ?? ""} ${dentist.last_name ?? ""}`.trim()
        : "Unknown",
      dentistEmail:  dentist?.email ?? null,
      // Submission state
      submitted:       !!existingLog,
      submittedAt:     existingLog?.submitted_at ?? null,
      logStatus:       existingLog?.status ?? null,
      actualCasesLogged: existingLog?.actual_cases ?? null,
    };
  });

  res.json(shaped);
});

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

  // Prevent duplicate submissions for the same booking
  const { data: duplicate } = await supabase
    .from("case_logs")
    .select("id")
    .eq("booking_id", parsed.data.booking_id)
    .maybeSingle();

  if (duplicate) {
    res.status(409).json({ error: "A case log has already been submitted for this booking." });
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
    .select(`*, users ( first_name, last_name, email )`)
    .order("created_at", { ascending: false });

  // Clinic users can only see their own submissions
  // if (req.user!.role === "clinic" || clinic) {
  //   const filterUserId = clinic ?? req.user!.id;
  //   query = query.eq("user_id", filterUserId);
  // }

  if (req.user!.role === "clinic") {
    // For clinic users, we want logs where the booking's instructor matches this user.
    // Since case_logs.user_id stores the *dentist* user_id, we can't filter directly.
    // Instead, join through the booking to match instructor name.
    // Simpler approach: look up the booking_ids this clinic owns from clinic-bookings logic,
    // then filter case_logs by those booking_ids.
    const { data: user } = await supabase
      .from("users").select("first_name, last_name").eq("id", req.user!.id).single();
    const instructorName = `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim();
    const { data: clinicBookings } = await supabase
      .from("bookings").select("id").ilike("instructor", `%${instructorName}%`);
    const ids = (clinicBookings ?? []).map(b => b.id);
    if (ids.length === 0) { res.json([]); return; }
    query = query.in("booking_id", ids);
  } else if (clinic) {
    // Admin filtering by a specific clinic user id
    query = query.eq("user_id", clinic);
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