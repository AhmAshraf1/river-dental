import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { sendEmail, templates } from "../lib/email";
import { createBookingForApplication, findUserIdByEmail } from "../lib/bookings";

export const adminRouter = Router();

// All admin routes require authentication + admin role
adminRouter.use(authenticate as any);
adminRouter.use(requireRole("admin") as any);

// ─────────────────────────────────────────────
// GET /admin/audit-logs
// ─────────────────────────────────────────────
const auditQuerySchema = z.object({
  entity: z.string().trim().max(60).optional(),
  actor:  z.string().uuid().optional(),
  action: z.string().trim().max(100).optional(),
  from:   z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to:     z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit:  z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

adminRouter.get("/audit-logs", async (req, res) => {
  const parsed = auditQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid query", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const q = parsed.data;

  let query = supabase
    .from("audit_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(q.offset, q.offset + q.limit - 1);

  if (q.entity) query = query.eq("entity", q.entity);
  if (q.actor)  query = query.eq("actor_id", q.actor);
  if (q.action) query = query.ilike("action", `%${q.action.replace(/[%_,()]/g, " ")}%`);
  if (q.from)   query = query.gte("created_at", `${q.from}T00:00:00Z`);
  if (q.to)     query = query.lte("created_at", `${q.to}T23:59:59.999Z`);

  const { data, error, count } = await query;
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205" || /audit_logs/.test(error.message ?? "");
    if (missing) {
      res.json({ items: [], total: 0, notInstalled: true });
      return;
    }
    res.status(500).json({ error: "Failed to load audit log" });
    return;
  }
  res.json({ items: data ?? [], total: count ?? 0 });
});

// ─────────────────────────────────────────────
// GET /admin/stats
// ─────────────────────────────────────────────
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const rangeSchema = z.object({
  from: z.string().regex(DATE_RE).optional(),
  to:   z.string().regex(DATE_RE).optional(),
}).refine((r) => !r.from || !r.to || r.from <= r.to, { message: "from must not be after to" });

/** Parses optional ?from=&to= (YYYY-MM-DD). Sends a 400 and returns null when invalid. */
function parseRange(req: any, res: any): { fromTs?: string; toTs?: string } | null {
  const parsed = rangeSchema.safeParse({ from: req.query.from || undefined, to: req.query.to || undefined });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid date range", details: parsed.error.flatten().fieldErrors });
    return null;
  }
  const { from, to } = parsed.data;
  return {
    fromTs: from ? `${from}T00:00:00Z` : undefined,
    toTs:   to   ? `${to}T23:59:59.999Z` : undefined,
  };
}

// ─────────────────────────────────────────────
// GET /admin/stats?from=&to=
// Range filters applications (applied_at) and bookings (created_at). Pending refunds are a
// current-state count and are never date filtered.
// ─────────────────────────────────────────────
adminRouter.get("/stats", async (req, res) => {
  const range = parseRange(req, res);
  if (!range) return;
  const { fromTs, toTs } = range;

  let leadsQ    = supabase.from("applications").select("*", { count: "exact", head: true });
  let activeQ   = supabase.from("bookings").select("*", { count: "exact", head: true }).eq("status", "active");
  let revenueQ  = supabase.from("bookings").select("total_price").eq("status", "active");
  if (fromTs) { leadsQ = leadsQ.gte("applied_at", fromTs); activeQ = activeQ.gte("created_at", fromTs); revenueQ = revenueQ.gte("created_at", fromTs); }
  if (toTs)   { leadsQ = leadsQ.lte("applied_at", toTs);   activeQ = activeQ.lte("created_at", toTs);   revenueQ = revenueQ.lte("created_at", toTs); }

  const [
    { count: totalLeads },
    { count: activeBookings },
    { count: pendingRefunds },
    { data: revenueData },
  ] = await Promise.all([
    leadsQ,
    activeQ,
    // refund_status enum: 'decision_pending' is the pending state
    supabase.from("refunds").select("*", { count: "exact", head: true }).eq("status", "decision_pending"),
    revenueQ,
  ]);

  const totalRevenue = revenueData?.reduce((sum: number, b: any) => sum + (b.total_price ?? 0), 0) ?? 0;

  res.json({
    totalLeads:     totalLeads     ?? 0,
    activeBookings: activeBookings ?? 0,
    pendingRefunds: pendingRefunds ?? 0,
    totalRevenue,
  });
});

// ─────────────────────────────────────────────
// GET /admin/funnel?from=&to=
// leads = applications in range; approved = those with status approved;
// booked = non-cancelled bookings linked to those applications; completed = linked bookings completed.
// ─────────────────────────────────────────────
adminRouter.get("/funnel", async (req, res) => {
  const range = parseRange(req, res);
  if (!range) return;
  const { fromTs, toTs } = range;

  let leadsQ    = supabase.from("applications").select("id", { count: "exact", head: true });
  let approvedQ = supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "approved");
  let bookedQ   = supabase.from("bookings").select("id, applications!inner(applied_at)", { count: "exact", head: true }).neq("status", "cancelled");
  let doneQ     = supabase.from("bookings").select("id, applications!inner(applied_at)", { count: "exact", head: true }).eq("status", "completed");
  if (fromTs) {
    leadsQ = leadsQ.gte("applied_at", fromTs); approvedQ = approvedQ.gte("applied_at", fromTs);
    bookedQ = bookedQ.gte("applications.applied_at", fromTs); doneQ = doneQ.gte("applications.applied_at", fromTs);
  }
  if (toTs) {
    leadsQ = leadsQ.lte("applied_at", toTs); approvedQ = approvedQ.lte("applied_at", toTs);
    bookedQ = bookedQ.lte("applications.applied_at", toTs); doneQ = doneQ.lte("applications.applied_at", toTs);
  }

  const [l, a, b, c] = await Promise.all([leadsQ, approvedQ, bookedQ, doneQ]);
  if (l.error || a.error || b.error || c.error) {
    res.status(500).json({ error: "Failed to load funnel" });
    return;
  }
  res.json({ leads: l.count ?? 0, approved: a.count ?? 0, booked: b.count ?? 0, completed: c.count ?? 0 });
});

// ─────────────────────────────────────────────
// GET /admin/monthly-stats?from=&to=
// Default: last 6 months of lead + booking counts. With a range: the months it spans
// (capped at the 24 months ending at `to`).
// ─────────────────────────────────────────────
adminRouter.get("/monthly-stats", async (req, res) => {
  const range = parseRange(req, res);
  if (!range) return;
  const now = new Date();
  const hasRange = Boolean(range.fromTs || range.toTs);

  let startYear = now.getFullYear();
  let startMonth0 = now.getMonth() - 5;
  let count = 6;
  if (hasRange) {
    const end = range.toTs ? new Date(range.toTs) : now;
    const startSrc = range.fromTs ? new Date(range.fromTs) : new Date(end.getUTCFullYear(), end.getUTCMonth() - 5, 1);
    const span = (end.getUTCFullYear() - startSrc.getUTCFullYear()) * 12 + (end.getUTCMonth() - startSrc.getUTCMonth()) + 1;
    count = Math.min(Math.max(span, 1), 24);
    startYear = end.getUTCFullYear();
    startMonth0 = end.getUTCMonth() - (count - 1);
  }

  // Month buckets (oldest first, for chart left→right)
  const months: { year: number; month: number; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(startYear, startMonth0 + i, 1);
    months.push({
      year:  d.getFullYear(),
      month: d.getMonth() + 1,                           // 1-indexed
      label: d.toLocaleString("default", { month: "short" }),
    });
  }

  const firstBucket = new Date(startYear, startMonth0, 1).toISOString();
  const lowerBound = hasRange && range.fromTs && range.fromTs > firstBucket ? range.fromTs : firstBucket;

  let appsQ = supabase.from("applications").select("applied_at").gte("applied_at", lowerBound);
  let bookQ = supabase.from("bookings").select("created_at").gte("created_at", lowerBound);
  if (range.toTs) { appsQ = appsQ.lte("applied_at", range.toTs); bookQ = bookQ.lte("created_at", range.toTs); }
  const [{ data: apps }, { data: bookings }] = await Promise.all([appsQ, bookQ]);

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
// PUT /admin/leads/bulk-status
// Approving stays per-lead (booking creation / emails live in PUT /leads/:id/status).
// Already-approved leads are skipped too: they may have a booking, so demoting them stays a
// deliberate per-lead action. Response: { updated, skipped }.
// ─────────────────────────────────────────────
const BulkStatusSchema = z.object({
  ids:    z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(["pending_review", "approved", "in_discussion", "waitlisted", "declined"]),
});

adminRouter.put("/leads/bulk-status", async (req, res) => {
  const parsed = BulkStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  if (parsed.data.status === "approved") {
    res.status(400).json({ error: "Approve leads one at a time so bookings and emails are created", code: "USE_SINGLE_APPROVE" });
    return;
  }

  const ids = [...new Set(parsed.data.ids)];
  const { data, error } = await supabase
    .from("applications")
    .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
    .in("id", ids)
    .neq("status", "approved")
    .select("id");

  if (error) {
    res.status(500).json({ error: "Failed to update leads" });
    return;
  }
  const updated = (data ?? []).length;
  res.json({ updated, skipped: ids.length - updated });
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
      // Literal (wildcard-escaped) case-insensitive match: "_" in an email must not match any character.
      userId = await findUserIdByEmail(existing.email);
    }

    if (userId) {
      await createBookingForApplication(existing, userId);
    } else {
      console.warn(`[admin/approve] could not resolve user for application ${existing.id}`);
    }
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// POST /admin/leads/:id/booking
// Manually (re)create the booking for an approved lead whose applicant has an account.
// ─────────────────────────────────────────────
adminRouter.post("/leads/:id/booking", async (req, res) => {
  const { data: lead } = await supabase
    .from("applications")
    .select("id, status, type, user_id, email, procedure_interest, destination, date_start, date_end, budget")
    .eq("id", req.params.id)
    .maybeSingle();
  if (!lead) { res.status(404).json({ error: "Lead not found" }); return; }
  if (lead.status !== "approved") {
    res.status(400).json({ error: "Lead must be approved first", code: "NOT_APPROVED" });
    return;
  }
  if (lead.type && lead.type !== "dentist") {
    res.status(400).json({ error: "Bookings are created for dentist applications only", code: "NOT_DENTIST" });
    return;
  }

  let userId = (lead.user_id as string | null) ?? null;
  if (!userId && lead.email) userId = await findUserIdByEmail(lead.email);
  if (!userId) {
    res.status(400).json({ error: "The applicant has no account yet", code: "NO_ACCOUNT" });
    return;
  }

  const { bookingId, created } = await createBookingForApplication(lead, userId);
  if (!created && bookingId) {
    res.status(409).json({ error: "A booking already exists for this lead", code: "EXISTS", bookingId });
    return;
  }
  if (!bookingId) { res.status(500).json({ error: "Failed to create booking" }); return; }
  res.status(201).json({ bookingId });
});

// ─────────────────────────────────────────────
// POST /admin/programs
// duration is TEXT ("5 Days") not an integer
// ─────────────────────────────────────────────
const ProgramSchema = z.object({
  title:          z.string().trim().min(1).max(120),
  destination_id: z.string().uuid(),
  duration:       z.string().trim().min(1).max(60),   // e.g. "5 Days"
  price:          z.number().positive().max(1_000_000),
  case_minimum:   z.number().int().positive().max(500),
  description:    z.string().trim().max(2000).nullable().optional(),
  subtitle:       z.string().trim().max(200).nullable().optional(),
  instructor:     z.string().trim().max(120).nullable().optional(),
  level:          z.string().trim().max(60).nullable().optional(),
  badge:          z.string().trim().max(60).nullable().optional(),
  next_date:      z.string().trim().max(60).nullable().optional(),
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
// Destinations (columns: country, city, flag, focus, description, image_url, is_active)
// No delete: programs reference destinations, so admins deactivate via is_active instead.
// ─────────────────────────────────────────────
const nullableText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === "" ? null : v));

const DestinationSchema = z.object({
  country:     z.string().trim().min(1).max(100),
  city:        z.string().trim().min(1).max(100),
  flag:        nullableText(16),
  focus:       nullableText(200),
  description: nullableText(2000),
  // http(s) only: z.url() alone also accepts javascript:/data: schemes.
  image_url:   z.string().trim().url().max(500).regex(/^https?:\/\//i, "Image URL must start with http:// or https://").nullable().optional().or(z.literal("").transform(() => null)),
  is_active:   z.boolean().optional(),
});
const DestinationUpdateSchema = DestinationSchema.partial();

adminRouter.get("/destinations", async (_req, res) => {
  const { data, error } = await supabase.from("destinations").select("*").order("country").order("city");
  if (error) {
    res.status(500).json({ error: "Failed to load destinations" });
    return;
  }
  res.json(data ?? []);
});

adminRouter.post("/destinations", async (req, res) => {
  const parsed = DestinationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const { data, error } = await supabase.from("destinations").insert(parsed.data).select().single();
  if (error) {
    res.status(500).json({ error: "Failed to create destination" });
    return;
  }
  res.status(201).json(data);
});

adminRouter.put("/destinations/:id", async (req, res) => {
  const idOk = z.string().uuid().safeParse(req.params.id);
  const parsed = DestinationUpdateSchema.safeParse(req.body);
  if (!idOk.success || !parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.success ? undefined : parsed.error.flatten().fieldErrors });
    return;
  }
  if (Object.keys(parsed.data).length === 0) {
    res.status(400).json({ error: "Nothing to update" });
    return;
  }
  const { data: existing } = await supabase.from("destinations").select("id").eq("id", req.params.id).maybeSingle();
  if (!existing) {
    res.status(404).json({ error: "Destination not found" });
    return;
  }
  const { data, error } = await supabase.from("destinations").update(parsed.data).eq("id", req.params.id).select().single();
  if (error) {
    res.status(500).json({ error: "Failed to update destination" });
    return;
  }
  res.json(data);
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
  name:           z.string().trim().min(1).max(120),   // full name, e.g. "Jane Smith"
  email:          z.string().trim().max(254).email(),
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
    if (error.code === "23505") { res.status(409).json({ error: "A rep with this email already exists." }); return; }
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
// ═══════════════════════════════════════════════════════════
// PROVIDER DASHBOARD — admin-side routing & approval endpoints
// Added for the provider dashboard feature. Provider-facing reads
// live in routes/provider.ts; these are the admin actions that
// drive the state changes those endpoints read.
// ═══════════════════════════════════════════════════════════
 
// ─────────────────────────────────────────────
// GET /admin/providers
// All providers, optionally filtered by specialty/country — used to
// pick recipients when routing an application.
// ─────────────────────────────────────────────
adminRouter.get("/providers", async (req, res) => {
  const { specialty, country } = req.query;
 
  let query = supabase.from("providers").select("*").order("created_at", { ascending: false });
 
  if (specialty) query = query.contains("specialties", [specialty as string]);
  if (country)   query = query.eq("country", country as string);
 
  const { data, error } = await query;
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  res.json(data);
});
 
// ─────────────────────────────────────────────
// POST /admin/applications/:id/route-to-providers
// Body: { provider_ids: string[] }
// Creates one provider_requests row per provider, snapshotting
// specialty/country/format from the application at routing time.
// ─────────────────────────────────────────────
const RouteToProvidersSchema = z.object({
  provider_ids: z.array(z.string().uuid()).min(1, "Select at least one provider"),
});
 
adminRouter.post("/applications/:id/route-to-providers", async (req, res) => {
  const parsed = RouteToProvidersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
 
  const { data: application } = await supabase
    .from("applications")
    .select("id, procedure_interest, country, case_description")
    .eq("id", req.params.id)
    .single();
 
  if (!application) { res.status(404).json({ error: "Application not found" }); return; }
 
  const rows = parsed.data.provider_ids.map(providerId => ({
    application_id: application.id,
    provider_id: providerId,
    specialty: application.procedure_interest ?? null,
    country: application.country ?? null,
    format: application.case_description ?? null,
    status: "routed" as const,
  }));
 
  const { data, error } = await supabase.from("provider_requests").insert(rows).select();
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  // Notify each routed provider (non-blocking)
  const { data: providers } = await supabase
    .from("providers")
    .select("id, email, name")
    .in("id", parsed.data.provider_ids);
 
  for (const provider of providers ?? []) {
    if (!provider.email) continue;
    const tpl = templates.providerNewRequest(provider.name, application.procedure_interest ?? "New request");
    sendEmail({ to: provider.email, ...tpl }).catch(err => console.error("[provider notify] error:", err));
  }
 
  res.status(201).json(data);
});
 
// ─────────────────────────────────────────────
// GET /admin/proposals
// All proposals, optional ?status= filter — admin review queue
// ─────────────────────────────────────────────
adminRouter.get("/proposals", async (req, res) => {
  const { status } = req.query;
 
  let query = supabase
    .from("proposals")
    .select(`
      id, request_id, provider_id, pricing, currency, proposed_dates, terms, notes,
      status, submitted_at, sent_to_applicant_at, admin_notes,
      providers ( name, email ),
      provider_requests ( specialty, country )
    `)
    .order("submitted_at", { ascending: false });
 
  if (status) query = query.eq("status", status as string);
 
  const { data, error } = await query;
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  res.json(data);
});
 
// ─────────────────────────────────────────────
// PUT /admin/proposals/:id/approve
// Admin approves a proposal → sends it on to the applicant.
// proposal.status: pending_admin_review → sent_to_applicant
// project.status:  awaiting_admin       → awaiting_applicant
// ─────────────────────────────────────────────
adminRouter.put("/proposals/:id/approve", async (req, res) => {
  const { data: proposal } = await supabase
    .from("proposals")
    .select("id, status, provider_id, providers ( name, email )")
    .eq("id", req.params.id)
    .single();
 
  if (!proposal) { res.status(404).json({ error: "Proposal not found" }); return; }
  if (proposal.status !== "pending_admin_review") {
    res.status(409).json({ error: "Only proposals awaiting admin review can be approved" });
    return;
  }
 
  const { data: updated, error } = await supabase
    .from("proposals")
    .update({ status: "sent_to_applicant", sent_to_applicant_at: new Date().toISOString() })
    .eq("id", req.params.id)
    .select()
    .single();
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  await supabase
    .from("provider_projects")
    .update({ status: "awaiting_applicant", updated_at: new Date().toISOString() })
    .eq("proposal_id", req.params.id);
 
  const provider: any = Array.isArray(proposal.providers) ? proposal.providers[0] : proposal.providers;
  if (provider?.email) {
    const tpl = templates.providerProposalDecision(provider.name, "approved");
    sendEmail({ to: provider.email, ...tpl }).catch(err => console.error("[provider notify] error:", err));
  }
 
  res.json(updated);
});
 
// ─────────────────────────────────────────────
// PUT /admin/proposals/:id/reject
// Body: { admin_notes?: string }
// proposal.status → rejected_by_admin ; project.status → declined
// ─────────────────────────────────────────────
const RejectProposalSchema = z.object({ admin_notes: z.string().trim().max(2000).optional() });
 
adminRouter.put("/proposals/:id/reject", async (req, res) => {
  const parsed = RejectProposalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
 
  const { data: proposal } = await supabase
    .from("proposals")
    .select("id, status, provider_id, providers ( name, email )")
    .eq("id", req.params.id)
    .single();
 
  if (!proposal) { res.status(404).json({ error: "Proposal not found" }); return; }
  if (proposal.status !== "pending_admin_review") {
    res.status(409).json({ error: "Only proposals awaiting admin review can be rejected" });
    return;
  }
 
  const { data: updated, error } = await supabase
    .from("proposals")
    .update({ status: "rejected_by_admin", admin_notes: parsed.data.admin_notes ?? null })
    .eq("id", req.params.id)
    .select()
    .single();
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  await supabase
    .from("provider_projects")
    .update({
      status: "declined",
      cancellation_reason: parsed.data.admin_notes ?? "Admin rejected the proposal",
      updated_at: new Date().toISOString(),
    })
    .eq("proposal_id", req.params.id);
 
  const provider: any = Array.isArray(proposal.providers) ? proposal.providers[0] : proposal.providers;
  if (provider?.email) {
    const tpl = templates.providerProposalDecision(provider.name, "rejected", parsed.data.admin_notes);
    sendEmail({ to: provider.email, ...tpl }).catch(err => console.error("[provider notify] error:", err));
  }
 
  res.json(updated);
});
 
// ─────────────────────────────────────────────
// PUT /admin/projects/:id/confirm
// Applicant accepted → project becomes confirmed
// ─────────────────────────────────────────────
adminRouter.put("/projects/:id/confirm", async (req, res) => {
  const StartDateSchema = z.object({ start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional() });
  const parsed = StartDateSchema.safeParse(req.body);
 
  const { data: project } = await supabase
    .from("provider_projects")
    .select("id, status")
    .eq("id", req.params.id)
    .single();
 
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  if (project.status !== "awaiting_applicant") {
    res.status(409).json({ error: "Only projects awaiting applicant decision can be confirmed" });
    return;
  }
 
  const { data, error } = await supabase
    .from("provider_projects")
    .update({
      status: "confirmed",
      start_date: parsed.success ? parsed.data.start_date ?? null : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  await supabase.from("proposals").update({ status: "accepted" }).eq("id", data.proposal_id);
 
  res.json(data);
});
 
// ─────────────────────────────────────────────
// PUT /admin/projects/:id/cancel
// Body: { reason: string, outcome?: 'cancelled' | 'declined' | 'expired' }
// Cancels/declines/expires a project at any stage, with a reason —
// surfaced verbatim in the provider's History tab.
// ─────────────────────────────────────────────
const CancelProjectSchema = z.object({
  reason: z.string().trim().min(1, "Reason is required").max(500),
  outcome: z.enum(["cancelled", "declined", "expired"]).default("cancelled"),
});
 
adminRouter.put("/projects/:id/cancel", async (req, res) => {
  const parsed = CancelProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
 
  const { data: existing } = await supabase
    .from("provider_projects")
    .select("id, status, provider_id, providers ( name, email )")
    .eq("id", req.params.id)
    .single();
 
  if (!existing) { res.status(404).json({ error: "Project not found" }); return; }
  if (["completed", "cancelled", "declined", "expired"].includes(existing.status)) {
    res.status(409).json({ error: "Project has already reached a final state" });
    return;
  }
 
  const { data, error } = await supabase
    .from("provider_projects")
    .update({
      status: parsed.data.outcome,
      cancellation_reason: parsed.data.reason,
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();
 
  if (error) { res.status(500).json({ error: error.message }); return; }
 
  const provider: any = Array.isArray(existing.providers) ? existing.providers[0] : existing.providers;
  if (provider?.email) {
    const tpl = templates.providerProjectCancelled(provider.name, parsed.data.reason);
    sendEmail({ to: provider.email, ...tpl }).catch(err => console.error("[provider notify] error:", err));
  }
 
  res.json(data);
});

// ─────────────────────────────────────────────
// GET /admin/projects?status=
// Provider projects with provider + applicant names (admin pipeline view)
// ─────────────────────────────────────────────
adminRouter.get("/projects", async (req, res) => {
  const { status } = req.query;
  let query = supabase
    .from("provider_projects")
    .select(`
      id, status, start_date, value, cancellation_reason, created_at, updated_at, proposal_id,
      providers ( name, email ),
      users ( first_name, last_name, email )
    `)
    .order("updated_at", { ascending: false });
  if (status) query = query.eq("status", status as string);

  const { data, error } = await query;
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json(data ?? []);
});

// ─────────────────────────────────────────────
// PUT /admin/projects/:id/complete
// confirmed → completed, and records the provider's earning (once per project)
// ─────────────────────────────────────────────
adminRouter.put("/projects/:id/complete", async (req, res) => {
  const { data: project } = await supabase
    .from("provider_projects")
    .select("id, status, provider_id, value")
    .eq("id", req.params.id)
    .single();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  if (project.status !== "confirmed") {
    res.status(409).json({ error: "Only confirmed projects can be completed" });
    return;
  }

  const { data, error } = await supabase
    .from("provider_projects")
    .update({ status: "completed", updated_at: new Date().toISOString() })
    .eq("id", project.id)
    .select()
    .single();
  if (error) { res.status(500).json({ error: error.message }); return; }

  const { data: existing } = await supabase
    .from("provider_earnings").select("id").eq("project_id", project.id).maybeSingle();

  if (!existing && project.value != null) {
    const now = new Date();
    const period = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().split("T")[0];
    const { error: earnErr } = await supabase.from("provider_earnings").insert({
      provider_id: project.provider_id,
      project_id: project.id,
      amount: project.value,
      period,
      paid_status: "pending",
    });
    if (earnErr) console.error("[admin/complete] earning insert failed:", earnErr.message);
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// GET /admin/earnings  /  PUT /admin/earnings/:id/paid
// ─────────────────────────────────────────────
adminRouter.get("/earnings", async (_req, res) => {
  const { data, error } = await supabase
    .from("provider_earnings")
    .select("id, amount, period, paid_status, created_at, project_id, providers ( name )")
    .order("created_at", { ascending: false });
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json(data ?? []);
});

adminRouter.put("/earnings/:id/paid", async (req, res) => {
  const { data, error } = await supabase
    .from("provider_earnings")
    .update({ paid_status: "paid" })
    .eq("id", req.params.id)
    .select()
    .single();
  if (error || !data) { res.status(404).json({ error: "Earning not found" }); return; }
  res.json(data);
});
