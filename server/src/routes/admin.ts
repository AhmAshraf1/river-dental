import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const adminRouter = Router();

// All admin routes require authentication + admin role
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
    // refund_status enum: 'decision_pending' is the pending state
    supabase.from("refunds").select("*", { count: "exact", head: true }).eq("status", "decision_pending"),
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
// GET /admin/monthly-stats
// Returns last 6 months of lead + booking counts for the overview chart.
// ─────────────────────────────────────────────
adminRouter.get("/monthly-stats", async (_req, res) => {
  // Build the last 6 month buckets (newest last, for chart left→right)
  const months: { year: number; month: number; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      year:  d.getFullYear(),
      month: d.getMonth() + 1,                           // 1-indexed
      label: d.toLocaleString("default", { month: "short" }),
    });
  }

  // Fetch all applications and bookings created in the last 6 months
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString();

  const [{ data: apps }, { data: bookings }] = await Promise.all([
    supabase
      .from("applications")
      .select("applied_at")
      .gte("applied_at", sixMonthsAgo),
    supabase
      .from("bookings")
      .select("created_at")
      .gte("created_at", sixMonthsAgo),
  ]);

  // Bucket counts per month
  const countByMonth = (
    rows: { applied_at?: string; created_at?: string }[],
    field: "applied_at" | "created_at",
  ) => {
    const map: Record<string, number> = {};
    for (const row of rows ?? []) {
      const raw = row[field];
      if (!raw) continue;
      const d = new Date(raw);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  };

  const leadMap    = countByMonth(apps     ?? [], "applied_at");
  const bookingMap = countByMonth(bookings ?? [], "created_at");

  const data = months.map(({ year, month, label }) => {
    const key = `${year}-${month}`;
    return {
      month:    label,
      leads:    leadMap[key]    ?? 0,
      enrolled: bookingMap[key] ?? 0,
    };
  });

  res.json(data);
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
    .order("applied_at", { ascending: false }); // applications uses applied_at not created_at

  if (status)    query = query.eq("status",               status);
  if (country)   query = query.eq("country",              country);
  if (procedure) query = query.eq("procedure_interest",   procedure);
  if (rep)       query = query.eq("rep_code",             rep);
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
// lead_status enum: pending_review | approved | in_discussion | waitlisted | declined
// ─────────────────────────────────────────────
const LeadStatusSchema = z.object({
  status: z.enum(["pending_review", "approved", "in_discussion", "waitlisted", "declined"]),
});

adminRouter.put("/leads/:id/status", async (req, res) => {
  const parsed = LeadStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("applications")
    .select(`
      id,
      status,
      type,
      user_id,
      email,
      first_name,
      last_name,
      procedure_interest,
      destination,
      date_start,
      date_end,
      budget
    `)
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  const { data, error } = await supabase
    .from("applications")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // On first dentist approval, auto-create a booking so Dentist Portal unlocks.
  if (
    parsed.data.status === "approved" &&
    existing.type === "dentist"
  ) {
    let userId = existing.user_id as string | null;

    // Backfill: old applications may not have user_id, so match via email.
    if (!userId && existing.email) {
      const { data: matchedUser } = await supabase
        .from("users")
        .select("id")
        .ilike("email", existing.email)
        .maybeSingle();
      userId = matchedUser?.id ?? null;
    }

    if (userId) {
      const { data: existingBooking } = await supabase
        .from("bookings")
        .select("id")
        .eq("application_id", existing.id)
        .maybeSingle();

      if (!existingBooking) {
        const startDate = existing.date_start ? new Date(existing.date_start) : null;
        const today = new Date();
        const daysUntil = startDate
          ? Math.max(0, Math.ceil((startDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)))
          : null;

        const snapshotDates =
          existing.date_start || existing.date_end
            ? `${existing.date_start ?? "TBD"}${existing.date_end ? ` to ${existing.date_end}` : ""}`
            : "TBD";

        const { error: bookingError } = await supabase
          .from("bookings")
          .insert({
            application_id: existing.id,
            user_id: userId,
            status: "active",
            payment_status: "pending",
            program_title: existing.procedure_interest ?? "Custom Program",
            destination: existing.destination ?? "TBD",
            dates: snapshotDates,
            days_until: daysUntil,
            total_price: existing.budget ?? null,
            deposit_amount: existing.budget ? Number(existing.budget) * 0.2 : null,
            minimum_cases: 0,
            expected_cases: 0,
            case_types: existing.procedure_interest ? [existing.procedure_interest] : [],
          });

        if (bookingError) {
          console.error("[admin/approve] booking create failed:", bookingError.message);
        }
      }
    } else {
      console.warn(`[admin/approve] could not resolve user for application ${existing.id}`);
    }
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// POST /admin/programs
// duration is TEXT ("5 Days") not an integer
// ─────────────────────────────────────────────
const ProgramSchema = z.object({
  title:          z.string().min(1),
  destination_id: z.string().uuid(),
  duration:       z.string().min(1),   // e.g. "5 Days"
  price:          z.number().positive(),
  case_minimum:   z.number().int().positive(),
  description:    z.string().optional(),
  subtitle:       z.string().optional(),
  instructor:     z.string().optional(),
  level:          z.string().optional(),
  badge:          z.string().optional(),
  next_date:      z.string().optional(),
  is_active:      z.boolean().optional(),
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
    .is("deleted_at", null)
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
// reps uses created_at (added via migration)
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
// reps uses name TEXT (single field), not first_name + last_name
// Auto-generates code: INITIALS-YEAR, e.g. JS-2026
// ─────────────────────────────────────────────
const RepSchema = z.object({
  name:           z.string().min(1),   // full name, e.g. "Jane Smith"
  email:          z.string().email(),
  commissionRate: z.number().min(0).max(1), // e.g. 0.10 = 10%
});

adminRouter.post("/reps", async (req, res) => {
  const parsed = RepSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { name, email, commissionRate } = parsed.data;

  // Derive initials from full name — take first letter of first and last word
  const parts    = name.trim().split(/\s+/);
  const initials = parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : `${parts[0][0]}${parts[0][1] ?? "X"}`.toUpperCase();

  const year     = new Date().getFullYear();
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
      name,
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
// Joins reps (name, code) and bookings (id, total_price)
// Optional filter: ?status=pending|approved|held_refund_review
// ─────────────────────────────────────────────
adminRouter.get("/commissions", async (req, res) => {
  const { status } = req.query;

  let query = supabase
    .from("commissions")
    .select(`
      id,
      rep_id,
      application_id,
      booking_id,
      dentist_name,
      program,
      sale_amount,
      commission_pct,
      commission_amount,
      status,
      approved_at,
      created_at,
      reps     ( name, code ),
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
// commission_status enum: pending | approved | held_refund_review
// ─────────────────────────────────────────────
const CommissionStatusSchema = z.object({
  status: z.enum(["pending", "approved", "held_refund_review"]),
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