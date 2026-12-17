// src/routes/provider.ts
//
// Provider-facing endpoints. Mounted at /provider in index.ts.
// All routes require an authenticated user with role "provider" and are
// scoped to that provider's own row via providers.owner_id — no
// cross-provider data exposure (mirrors dso.ts conventions exactly).
//
// NOTE on open product questions (see provider-dashboard-brief.md §7):
// - Identity masking: applicant name/email are withheld on /requests,
//   /projects and /history until the applicant has accepted (project
//   confirmed/completed). Flip
//   `MASK_APPLICANT_UNTIL_APPROVED` below if product decides otherwise.
// - Multi-seat institutions: one login per provider (owner_id), same
//   pattern as `dsos`. Revisit if product asks for multiple staff seats.
// - Proposal editing: while a proposal sits at admin review the provider can
//   edit it in place (PUT /proposals/:id) or withdraw + resubmit.
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { sendEmail } from "../lib/email";
import { isMissingSchema, migrationRequired } from "../lib/migration";

export const providerRouter = Router();

const MASK_APPLICANT_UNTIL_APPROVED = true;

// Same placeholder /requests uses pre-approval. On projects, identity is
// revealed only once the project is confirmed (or completed).
const MASKED_APPLICANT_NAME = "Applicant (pending match)";
const IDENTITY_VISIBLE_PROJECT_STATUSES = ["confirmed", "completed"];
function projectShowsIdentity(status: string): boolean {
  return !MASK_APPLICANT_UNTIL_APPROVED || IDENTITY_VISIBLE_PROJECT_STATUSES.includes(status);
}

providerRouter.use(authenticate as any);
providerRouter.use(requireRole("provider") as any);

// Small helper — resolve the providers.id row for the authenticated user
async function getOwnProviderId(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("providers")
    .select("id")
    .eq("owner_id", userId)
    .maybeSingle();
  return data?.id ?? null;
}

// ─────────────────────────────────────────────
// GET /provider/me
// Profile, verification, and completion status
// ─────────────────────────────────────────────
providerRouter.get("/me", async (req: AuthRequest, res) => {
  const { data, error } = await supabase
    .from("providers")
    .select("*")
    .eq("owner_id", req.user!.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Provider profile not found" });
    return;
  }

  res.json({
    id: data.id,
    name: data.name,
    type: data.type,
    specialties: data.specialties ?? [],
    country: data.country,
    contactName: data.contact_name,
    contactRole: data.contact_role,
    email: data.email,
    phone: data.phone,
    verificationStatus: data.verification_status,
    profileCompletion: data.profile_completion ?? {},
    payoutDetailsStatus: data.payout_details_status,
  });
});

// ─────────────────────────────────────────────
// GET /provider/metrics
// Summary numbers for the top KPI cards
// ─────────────────────────────────────────────
providerRouter.get("/metrics", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const [
    { count: newRequests },
    { count: activeProjects },
    { data: allProposals },
    { data: earnings },
  ] = await Promise.all([
    supabase.from("provider_requests").select("*", { count: "exact", head: true })
      .eq("provider_id", providerId).eq("status", "routed"),
    supabase.from("provider_projects").select("*", { count: "exact", head: true })
      .eq("provider_id", providerId).in("status", ["awaiting_admin", "awaiting_applicant", "confirmed"]),
    supabase.from("proposals").select("status").eq("provider_id", providerId),
    supabase.from("provider_earnings").select("amount").eq("provider_id", providerId),
  ]);

  const decided = (allProposals ?? []).filter(p => p.status === "accepted" || p.status === "rejected_by_admin" || p.status === "withdrawn");
  const accepted = (allProposals ?? []).filter(p => p.status === "accepted");
  const acceptanceRate = decided.length > 0 ? Math.round((accepted.length / decided.length) * 100) : 0;
  const totalEarned = (earnings ?? []).reduce((sum, e) => sum + (e.amount ?? 0), 0);

  res.json({
    newRequests: newRequests ?? 0,
    activeProjects: activeProjects ?? 0,
    proposalAcceptanceRate: acceptanceRate,
    totalEarned,
  });
});

// ─────────────────────────────────────────────
// GET /provider/requests?status=new
// Routed requests awaiting a proposal from this provider
// ─────────────────────────────────────────────
providerRouter.get("/requests", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { status } = req.query;

  let query = supabase
    .from("provider_requests")
    .select(`
      id, application_id, specialty, country, format, status, routed_at,
      applications ( first_name, last_name, email, case_description, date_start, date_end )
    `)
    .eq("provider_id", providerId)
    .order("routed_at", { ascending: false });

  if (status === "new") {
    query = query.eq("status", "routed");
  } else if (status) {
    query = query.eq("status", status as string);
  }

  const { data, error } = await query;

  if (error) { res.status(500).json({ error: error.message }); return; }

  // This provider's latest proposal per request (drives masking + withdraw)
  const requestIds = (data ?? []).map((r: any) => r.id);
  const { data: proposals } = requestIds.length
    ? await supabase
        .from("proposals")
        .select("id, request_id, status, submitted_at")
        .eq("provider_id", providerId)
        .in("request_id", requestIds)
        .order("submitted_at", { ascending: false })
    : { data: [] as any[] };
  const proposalByRequest: Record<string, any> = {};
  for (const p of proposals ?? []) if (!proposalByRequest[p.request_id]) proposalByRequest[p.request_id] = p;

  const shaped = (data ?? []).map((r: any) => {
    const app = Array.isArray(r.applications) ? r.applications[0] : r.applications;
    const proposal = proposalByRequest[r.id];
    // Identity is revealed only once the applicant has accepted (project
    // confirmed) — same rule as /projects and /history.
    const accepted = proposal?.status === "accepted";
    const showIdentity = !MASK_APPLICANT_UNTIL_APPROVED || accepted;
    return {
      id: r.id,
      applicationId: r.application_id,
      specialty: r.specialty,
      country: r.country,
      format: r.format,
      status: r.status,
      proposalId: proposal?.id ?? null,
      proposalStatus: proposal?.status ?? null,
      submittedAt: r.routed_at,
      caseDescription: app?.case_description ?? null,
      dateStart: app?.date_start ?? null,
      dateEnd: app?.date_end ?? null,
      // Identity masked pre-approval per MASK_APPLICANT_UNTIL_APPROVED default
      applicantName: showIdentity ? `${app?.first_name ?? ""} ${app?.last_name ?? ""}`.trim() : "Applicant (pending match)",
      applicantEmail: showIdentity ? app?.email ?? null : null,
    };
  });

  res.json(shaped);
});

// ─────────────────────────────────────────────
// POST /provider/requests/:id/proposals
// Submit a proposal in response to a routed request.
// Also creates the linked provider_project row (status: awaiting_admin)
// so the dashboard can immediately show it under "Active projects".
// ─────────────────────────────────────────────
const ProposalSchema = z.object({
  pricing: z.number().positive().max(1_000_000),
  currency: z.string().trim().max(10).default("USD"),
  proposed_dates: z.string().trim().min(1, "Proposed dates are required").max(200),
  terms: z.string().trim().min(1, "Terms are required").max(2000),
  notes: z.string().trim().max(2000).optional(),
});

providerRouter.post("/requests/:id/proposals", async (req: AuthRequest, res) => {
  const parsed = ProposalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  // Verify the request belongs to this provider and is still open
  const { data: request } = await supabase
    .from("provider_requests")
    .select("id, status, application_id")
    .eq("id", req.params.id)
    .eq("provider_id", providerId)
    .single();

  if (!request) { res.status(404).json({ error: "Request not found" }); return; }
  if (request.status !== "routed") {
    res.status(409).json({ error: "A proposal has already been submitted for this request." });
    return;
  }

  // Resolve applicant user id from the underlying application (if linked)
  const { data: application } = await supabase
    .from("applications")
    .select("user_id")
    .eq("id", request.application_id)
    .maybeSingle();

  const d = parsed.data;

  const { data: proposal, error: proposalError } = await supabase
    .from("proposals")
    .insert({
      request_id: request.id,
      provider_id: providerId,
      pricing: d.pricing,
      currency: d.currency,
      proposed_dates: d.proposed_dates,
      terms: d.terms,
      notes: d.notes ?? null,
      status: "pending_admin_review",
    })
    .select()
    .single();

  if (proposalError || !proposal) {
    res.status(500).json({ error: proposalError?.message ?? "Failed to submit proposal" });
    return;
  }

  const { error: projectError } = await supabase
    .from("provider_projects")
    .insert({
      proposal_id: proposal.id,
      provider_id: providerId,
      applicant_id: application?.user_id ?? null,
      status: "awaiting_admin",
      value: d.pricing,
    });

  if (projectError) {
    console.error("[provider/proposals] project create failed:", projectError.message);
  }

  await supabase
    .from("provider_requests")
    .update({ status: "proposal_submitted", updated_at: new Date().toISOString() })
    .eq("id", request.id);

  res.status(201).json(proposal);
});

// ─────────────────────────────────────────────
// POST /provider/requests/:id/decline   { reason? }
// "Not interested" — only while the request is still routed (no proposal yet).
// ─────────────────────────────────────────────
const DeclineSchema = z.object({ reason: z.string().trim().max(1000).optional() });

const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

providerRouter.post("/requests/:id/decline", async (req: AuthRequest, res) => {
  const parsed = DeclineSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data: request } = await supabase
    .from("provider_requests")
    .select("id, status, specialty, country")
    .eq("id", req.params.id)
    .eq("provider_id", providerId)
    .maybeSingle();
  if (!request) { res.status(404).json({ error: "Request not found" }); return; }
  if (request.status !== "routed") {
    res.status(409).json({ error: "Only new requests can be declined", code: "NOT_DECLINABLE" });
    return;
  }

  const now = new Date().toISOString();
  const reason = parsed.data.reason || null;
  let { error } = await supabase
    .from("provider_requests")
    .update({ status: "declined", decline_reason: reason, declined_at: now, updated_at: now })
    .eq("id", request.id)
    .eq("provider_id", providerId)
    .eq("status", "routed");
  if (error && isMissingSchema(error)) {
    // Pre-0006: the decline columns don't exist yet — still record the status, drop the reason.
    ({ error } = await supabase
      .from("provider_requests")
      .update({ status: "declined", updated_at: now })
      .eq("id", request.id)
      .eq("provider_id", providerId)
      .eq("status", "routed"));
  }
  if (error) {
    if (isMissingSchema(error)) { migrationRequired(res); return; }
    res.status(500).json({ error: error.message });
    return;
  }

  // Best-effort admin notification
  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail) {
    sendEmail({
      to: adminEmail,
      subject: "Provider declined a routed request",
      html: `<div style="font-family:sans-serif"><p>A provider declined a routed request (${escHtml(String(request.specialty ?? ""))}, ${escHtml(String(request.country ?? ""))}).</p>` +
        `<p>Request: ${escHtml(request.id)}</p><p>Reason: ${reason ? escHtml(reason) : "<em>none given</em>"}</p></div>`,
    }).catch((err) => console.error("[provider/decline] notify error:", err));
  }

  res.json({ id: request.id, status: "declined" });
});

// ─────────────────────────────────────────────
// Profile change requests (admin-approved edits to the provider profile)
// POST /provider/profile-change-requests, GET /provider/profile-change-requests
// ─────────────────────────────────────────────
const phoneRe = /^\+?[0-9 ()-]{8,20}$/;
const ChangeRequestSchema = z.object({
  contactName: z.string().trim().min(1).max(120).optional(),
  contactRole: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  phone: z.string().trim().regex(phoneRe, "Invalid phone number").optional(),
  country: z.string().trim().min(1).max(100).optional(),
  specialties: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  capacityNote: z.string().trim().max(500).optional(),
  payoutDetailsReady: z.boolean().optional(),
  note: z.string().trim().max(1000).optional(),
}).refine(
  (d) => (["contactName", "contactRole", "email", "phone", "country", "specialties", "payoutDetailsReady"] as const).some((k) => d[k] !== undefined)
    || !!d.capacityNote,
  { message: "Provide at least one change" },
);

providerRouter.post("/profile-change-requests", async (req: AuthRequest, res) => {
  const parsed = ChangeRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    res.status(400).json({
      error: "Validation failed",
      details: flat.formErrors.length ? { ...flat.fieldErrors, _: flat.formErrors } : flat.fieldErrors,
    });
    return;
  }
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data: pending, error: pendErr } = await supabase
    .from("provider_change_requests")
    .select("id")
    .eq("provider_id", providerId)
    .eq("status", "pending")
    .maybeSingle();
  if (pendErr) {
    if (isMissingSchema(pendErr)) { migrationRequired(res); return; }
    res.status(500).json({ error: pendErr.message });
    return;
  }
  if (pending) {
    res.status(409).json({ error: "You already have a change request awaiting review", code: "PENDING_EXISTS" });
    return;
  }

  const changes: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed.data)) if (v !== undefined && v !== "") changes[k] = v;

  const { data, error } = await supabase
    .from("provider_change_requests")
    .insert({ provider_id: providerId, requested_by: req.user!.id, changes, status: "pending" })
    .select("id, changes, status, admin_notes, created_at, decided_at")
    .single();
  if (error || !data) {
    if (isMissingSchema(error)) { migrationRequired(res); return; }
    res.status(500).json({ error: error?.message ?? "Failed to create change request" });
    return;
  }
  res.status(201).json(shapeChangeRequest(data));
});

function shapeChangeRequest(r: any) {
  return {
    id: r.id,
    changes: r.changes ?? {},
    status: r.status,
    adminNotes: r.admin_notes ?? null,
    createdAt: r.created_at,
    decidedAt: r.decided_at ?? null,
  };
}

providerRouter.get("/profile-change-requests", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data, error } = await supabase
    .from("provider_change_requests")
    .select("id, changes, status, admin_notes, created_at, decided_at")
    .eq("provider_id", providerId)
    .order("created_at", { ascending: false });
  if (error) {
    if (isMissingSchema(error)) { res.json({ items: [], notInstalled: true }); return; }
    res.status(500).json({ error: error.message });
    return;
  }
  res.json({ items: (data ?? []).map(shapeChangeRequest) });
});

// ─────────────────────────────────────────────
// PUT /provider/proposals/:id
// Edit a proposal while it still awaits admin review. Same fields/validation
// as create. Only the owning provider (others get 404, no existence leak).
// ─────────────────────────────────────────────
providerRouter.put("/proposals/:id", async (req: AuthRequest, res) => {
  const parsed = ProposalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data: existing } = await supabase
    .from("proposals")
    .select("id, status")
    .eq("id", req.params.id)
    .eq("provider_id", providerId)
    .maybeSingle();

  if (!existing) { res.status(404).json({ error: "Proposal not found" }); return; }
  if (existing.status !== "pending_admin_review") {
    res.status(409).json({ error: "Only proposals awaiting admin review can be edited", code: "NOT_EDITABLE" });
    return;
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const { data: updated, error } = await supabase
    .from("proposals")
    .update({
      pricing: d.pricing,
      currency: d.currency,
      proposed_dates: d.proposed_dates,
      terms: d.terms,
      notes: d.notes ?? null,
      updated_at: now,
    })
    .eq("id", existing.id)
    .eq("provider_id", providerId)
    .eq("status", "pending_admin_review")
    .select()
    .single();

  if (error || !updated) {
    res.status(500).json({ error: error?.message ?? "Failed to update proposal" });
    return;
  }

  // Keep the placeholder project's displayed value in sync
  await supabase.from("provider_projects")
    .update({ value: d.pricing, updated_at: now })
    .eq("proposal_id", existing.id)
    .eq("status", "awaiting_admin");

  res.json(updated);
});

// ─────────────────────────────────────────────
// POST /provider/proposals/:id/withdraw
// Only while the proposal still sits at admin review. The request goes back
// to "routed" so the provider can resubmit; the placeholder project is cancelled.
// ─────────────────────────────────────────────
providerRouter.post("/proposals/:id/withdraw", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data: proposal } = await supabase
    .from("proposals")
    .select("id, status, request_id")
    .eq("id", req.params.id)
    .eq("provider_id", providerId)
    .maybeSingle();

  if (!proposal) { res.status(404).json({ error: "Proposal not found" }); return; }
  if (proposal.status !== "pending_admin_review") {
    res.status(409).json({ error: "Only proposals awaiting admin review can be withdrawn" });
    return;
  }

  const now = new Date().toISOString();
  await supabase.from("proposals").update({ status: "withdrawn", updated_at: now }).eq("id", proposal.id);
  await supabase.from("provider_projects")
    .update({ status: "cancelled", cancellation_reason: "Proposal withdrawn by provider", updated_at: now })
    .eq("proposal_id", proposal.id)
    .eq("status", "awaiting_admin");
  await supabase.from("provider_requests")
    .update({ status: "routed", updated_at: now })
    .eq("id", proposal.request_id);

  res.json({ id: proposal.id, status: "withdrawn" });
});

// ─────────────────────────────────────────────
// GET /provider/projects?status=active
// Active projects with their pipeline stage
// ─────────────────────────────────────────────
providerRouter.get("/projects", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { status } = req.query;

  let query = supabase
    .from("provider_projects")
    .select(`
      id, status, start_date, value, created_at, updated_at,
      proposals ( id, pricing, currency, proposed_dates, terms, notes, status, submitted_at, sent_to_applicant_at ),
      users ( first_name, last_name )
    `)
    .eq("provider_id", providerId)
    .order("created_at", { ascending: false });

  if (status === "active") {
    query = query.in("status", ["awaiting_admin", "awaiting_applicant", "confirmed"]);
  } else if (status) {
    query = query.eq("status", status as string);
  }

  const { data, error } = await query;

  if (error) { res.status(500).json({ error: error.message }); return; }

  const shaped = (data ?? []).map((p: any) => {
    const applicant = Array.isArray(p.users) ? p.users[0] : p.users;
    const proposal  = Array.isArray(p.proposals) ? p.proposals[0] : p.proposals;
    return {
      id: p.id,
      status: p.status,
      startDate: p.start_date,
      value: p.value,
      createdAt: p.created_at,
      updatedAt: p.updated_at ?? null,
      proposalStatus: proposal?.status ?? null,
      proposalSubmittedAt: proposal?.submitted_at ?? null,
      proposalSentAt: proposal?.sent_to_applicant_at ?? null,
      proposalId: proposal?.id ?? null,
      proposedDates: proposal?.proposed_dates ?? null,
      terms: proposal?.terms ?? null,
      pricing: proposal?.pricing ?? null,
      currency: proposal?.currency ?? null,
      notes: proposal?.notes ?? null,
      applicantName: !applicant
        ? null
        : projectShowsIdentity(p.status)
          ? `${applicant.first_name ?? ""} ${applicant.last_name ?? ""}`.trim()
          : MASKED_APPLICANT_NAME,
    };
  });

  res.json(shaped);
});

// ─────────────────────────────────────────────
// GET /provider/history
// Completed / cancelled / declined / expired projects, with reasons
// ─────────────────────────────────────────────
providerRouter.get("/history", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const { data, error } = await supabase
    .from("provider_projects")
    .select(`
      id, status, start_date, value, cancellation_reason, created_at, updated_at,
      proposals ( status, submitted_at, sent_to_applicant_at ),
      users ( first_name, last_name )
    `)
    .eq("provider_id", providerId)
    .in("status", ["completed", "cancelled", "declined", "expired"])
    .order("updated_at", { ascending: false });

  if (error) { res.status(500).json({ error: error.message }); return; }

  const outcomeMap: Record<string, string> = {
    completed: "Completed",
    cancelled: "Cancelled",
    declined: "Declined",
    expired: "Expired",
  };

  const shaped = (data ?? []).map((p: any) => {
    const applicant = Array.isArray(p.users) ? p.users[0] : p.users;
    const proposal  = Array.isArray(p.proposals) ? p.proposals[0] : p.proposals;
    return {
      id: p.id,
      status: p.status,
      createdAt: p.created_at ?? null,
      proposalStatus: proposal?.status ?? null,
      proposalSubmittedAt: proposal?.submitted_at ?? null,
      proposalSentAt: proposal?.sent_to_applicant_at ?? null,
      startDate: p.start_date ?? null,
      outcome: outcomeMap[p.status] ?? p.status,
      reason: p.cancellation_reason ?? null,
      value: p.value,
      date: p.updated_at,
      applicantName: !applicant
        ? null
        : projectShowsIdentity(p.status)
          ? `${applicant.first_name ?? ""} ${applicant.last_name ?? ""}`.trim()
          : MASKED_APPLICANT_NAME,
    };
  });

  res.json(shaped);
});

// ─────────────────────────────────────────────
// GET /provider/earnings?range=3m|6m|12m|all  (or ?from=YYYY-MM-DD&to=YYYY-MM-DD)
// Monthly earnings time series. Each item keeps { month, earnings } and adds
// { key: "YYYY-MM", paid, pending, payoutStatus } from provider_earnings.paid_status.
// ─────────────────────────────────────────────
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

providerRouter.get("/earnings", async (req: AuthRequest, res) => {
  const providerId = await getOwnProviderId(req.user!.id);
  if (!providerId) { res.status(404).json({ error: "Provider profile not found" }); return; }

  const from = typeof req.query.from === "string" ? req.query.from : undefined;
  const to = typeof req.query.to === "string" ? req.query.to : undefined;
  if ((from && (!DATE_RE.test(from) || isNaN(Date.parse(from)))) || (to && (!DATE_RE.test(to) || isNaN(Date.parse(to))))) {
    res.status(400).json({ error: "from/to must be YYYY-MM-DD" });
    return;
  }
  if (from && to && from > to) { res.status(400).json({ error: "from must not be after to" }); return; }

  const rangeParam = typeof req.query.range === "string" ? req.query.range : "6m";
  const all = rangeParam === "all" && !from && !to;
  const months = rangeParam.endsWith("m") ? Math.min(Math.max(parseInt(rangeParam, 10) || 6, 1), 60) : 6;

  const now = new Date();
  const thisMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  let startMonth: Date | null; // null => derive from data (range=all)
  let endMonth = thisMonth;
  if (from || to) {
    startMonth = from ? new Date(from + "T00:00:00Z") : new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - (months - 1), 1));
    startMonth = new Date(Date.UTC(startMonth.getUTCFullYear(), startMonth.getUTCMonth(), 1));
    if (to) { const t = new Date(to + "T00:00:00Z"); endMonth = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1)); }
  } else if (all) {
    startMonth = null;
  } else {
    startMonth = new Date(Date.UTC(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - (months - 1), 1));
  }

  const buildQuery = (cols: string) => {
    let q = supabase.from("provider_earnings").select(cols).eq("provider_id", providerId);
    if (startMonth) q = q.gte("period", startMonth.toISOString().split("T")[0]);
    if (to) q = q.lte("period", to);
    return q;
  };
  let { data, error } = await buildQuery("amount, period, paid_status");
  if (error && isMissingSchema(error)) ({ data, error } = await buildQuery("amount, period"));
  if (error) { res.status(500).json({ error: error.message }); return; }

  const totals: Record<string, { paid: number; pending: number }> = {};
  let minKey: Date | null = null;
  for (const row of (data ?? []) as any[]) {
    if (!row.period) continue;
    const d = new Date(row.period);
    if (isNaN(d.getTime())) continue;
    const key = monthKey(d);
    const t = (totals[key] ??= { paid: 0, pending: 0 });
    const amt = Number(row.amount ?? 0);
    if (row.paid_status === "paid") t.paid += amt; else t.pending += amt;
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
    if (!minKey || m < minKey) minKey = m;
  }

  const first = startMonth ?? minKey ?? thisMonth;
  const multiYear = first.getUTCFullYear() !== endMonth.getUTCFullYear() || months > 12;
  const series: any[] = [];
  for (let d = new Date(first); d <= endMonth && series.length < 600; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const key = monthKey(d);
    const t = totals[key] ?? { paid: 0, pending: 0 };
    const label = MONTH_NAMES[d.getUTCMonth()] + (multiYear ? ` ${String(d.getUTCFullYear()).slice(2)}` : "");
    series.push({
      month: label,
      key,
      earnings: t.paid + t.pending,
      paid: t.paid,
      pending: t.pending,
      payoutStatus: t.paid + t.pending === 0 ? null : t.pending === 0 ? "paid" : t.paid === 0 ? "pending" : "partial",
    });
  }

  res.json(series);
});
