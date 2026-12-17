// src/routes/adminDsos.ts — admin management of DSOs, cohorts, cohort members and associate requests.
// Mounted (admin only) at /admin/dsos, /admin/cohorts, /admin/cohort-members, /admin/associate-requests.
// Keep work light (Workers CPU budget): every list is a fixed number of queries, never per-row.
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { phoneRegex, LIMITS } from "../lib/validators";
import { escapeLike, isMissingSchema, migrationRequired } from "../lib/migration";
import { findCurrentBookingId } from "../lib/bookings";

const guard = [authenticate as any, requireRole("admin") as any];
const mk = () => { const r = Router(); r.use(...guard); return r; };

export const adminDsosRouter = mk();               // /admin/dsos
export const adminCohortsRouter = mk();            // /admin/cohorts
export const adminCohortMembersRouter = mk();      // /admin/cohort-members
export const adminAssociateRequestsRouter = mk();  // /admin/associate-requests

const uuid = z.string().uuid();
const badId = (res: any) => res.status(400).json({ error: "Invalid id", code: "INVALID_ID" });
const nullIfEmpty = (v: string | null | undefined) => (v === undefined ? undefined : v === null || v === "" ? null : v);

// ── Shapes ───────────────────────────────────────────────────────────────────
const DSO_COLS = "id, owner_id, name, contact_name, contact_role, email, phone, location_count, associate_count, created_at";

function dsoOut(r: any, ownerEmail: string | null, cohortCount: number) {
  return {
    id: r.id,
    name: r.name,
    contactName: r.contact_name ?? null,
    contactRole: r.contact_role ?? null,
    email: r.email ?? null,
    phone: r.phone ?? null,
    locationCount: r.location_count ?? null,
    associateCount: r.associate_count ?? null,
    ownerId: r.owner_id ?? null,
    ownerEmail,
    cohortCount,
    createdAt: r.created_at,
  };
}

const COHORT_COLS = "id, dso_id, program_id, program_title, destination, dates, created_at";
const MEMBER_COLS = "id, cohort_id, booking_id, user_id, status, cases_completed, completion";

function memberOut(m: any, u: any) {
  return {
    id: m.id,
    userId: m.user_id ?? null,
    name: u ? `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() : "",
    email: u?.email ?? null,
    bookingId: m.booking_id ?? null,
    status: m.status ?? null,
    casesCompleted: m.cases_completed ?? null,
    completion: m.completion ?? null,
  };
}

function cohortOut(c: any, members: any[]) {
  return {
    id: c.id,
    programId: c.program_id ?? null,
    programTitle: c.program_title ?? null,
    destination: c.destination ?? null,
    dates: c.dates ?? null,
    createdAt: c.created_at,
    members,
  };
}

/** One members query + one users query for any number of cohorts. Returns cohort_id -> members[]. */
async function loadMembers(cohortIds: string[]): Promise<Map<string, any[]>> {
  const byCohort = new Map<string, any[]>();
  if (cohortIds.length === 0) return byCohort;
  const { data: rows } = await supabase.from("cohort_members").select(MEMBER_COLS).in("cohort_id", cohortIds);
  const members = (rows ?? []) as any[];
  const userIds = [...new Set(members.map((m) => m.user_id).filter(Boolean))];
  const userMap = new Map<string, any>();
  if (userIds.length) {
    const { data: users } = await supabase.from("users").select("id, first_name, last_name, email").in("id", userIds);
    for (const u of (users ?? []) as any[]) userMap.set(u.id, u);
  }
  for (const m of members) {
    const list = byCohort.get(m.cohort_id) ?? [];
    list.push(memberOut(m, userMap.get(m.user_id)));
    byCohort.set(m.cohort_id, list);
  }
  return byCohort;
}

// ── DSOs ─────────────────────────────────────────────────────────────────────
const optStr = (max: number) => z.string().trim().max(max).optional();
const DsoFields = {
  contactName: optStr(LIMITS.name * 2),
  contactRole: optStr(LIMITS.short),
  email: z.union([z.literal(""), z.string().trim().max(LIMITS.email).email()]).optional(),
  phone: z.union([z.literal(""), z.string().trim().regex(phoneRegex, "Valid phone number is required")]).optional(),
  locationCount: z.number().int().min(0).max(10000).nullable().optional(),
  associateCount: z.string().trim().max(20).optional(),
  ownerEmail: z.union([z.literal(""), z.string().trim().max(LIMITS.email).email()]).optional(),
};
const DsoCreateSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(120), ...DsoFields }).strict();
const DsoUpdateSchema = z.object({ name: z.string().trim().min(1).max(120).optional(), ...DsoFields }).strict();

/** Resolves an owner by email: returns the user or sends the error response and returns null. */
async function resolveOwner(res: any, ownerEmail: string, excludeDsoId?: string): Promise<{ id: string; email: string } | null> {
  const { data: user } = await supabase
    .from("users").select("id, email, role").ilike("email", escapeLike(ownerEmail)).maybeSingle();
  if (!user) { res.status(404).json({ error: "No user with that email", code: "USER_NOT_FOUND" }); return null; }
  if (user.role !== "dso") { res.status(400).json({ error: "That user is not a DSO account", code: "OWNER_NOT_DSO" }); return null; }
  let q = supabase.from("dsos").select("id").eq("owner_id", user.id);
  if (excludeDsoId) q = q.neq("id", excludeDsoId);
  const { data: owned } = await q.maybeSingle();
  if (owned) { res.status(409).json({ error: "That user already owns a DSO", code: "OWNER_TAKEN" }); return null; }
  return { id: user.id, email: user.email };
}

function dsoRow(d: z.infer<typeof DsoUpdateSchema>) {
  const row: Record<string, unknown> = {};
  if (d.name !== undefined) row.name = d.name;
  if (d.contactName !== undefined) row.contact_name = nullIfEmpty(d.contactName);
  if (d.contactRole !== undefined) row.contact_role = nullIfEmpty(d.contactRole);
  if (d.email !== undefined) row.email = nullIfEmpty(d.email)?.toLowerCase() ?? null;
  if (d.phone !== undefined) row.phone = nullIfEmpty(d.phone);
  if (d.locationCount !== undefined) row.location_count = d.locationCount;
  if (d.associateCount !== undefined) row.associate_count = nullIfEmpty(d.associateCount);
  return row;
}

// GET /admin/dsos
adminDsosRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase.from("dsos").select(DSO_COLS).order("created_at", { ascending: false });
  if (error) { res.status(500).json({ error: "Failed to load DSOs" }); return; }
  const dsos = (data ?? []) as any[];
  if (dsos.length === 0) { res.json([]); return; }

  const ownerIds = [...new Set(dsos.map((d) => d.owner_id).filter(Boolean))];
  const [owners, cohorts] = await Promise.all([
    ownerIds.length ? supabase.from("users").select("id, email").in("id", ownerIds) : Promise.resolve({ data: [] as any[] }),
    supabase.from("cohorts").select("dso_id").in("dso_id", dsos.map((d) => d.id)),
  ]);
  const emailById = new Map<string, string>(((owners.data ?? []) as any[]).map((u) => [u.id, u.email]));
  const counts = new Map<string, number>();
  for (const c of (cohorts.data ?? []) as any[]) counts.set(c.dso_id, (counts.get(c.dso_id) ?? 0) + 1);

  res.json(dsos.map((d) => dsoOut(d, emailById.get(d.owner_id) ?? null, counts.get(d.id) ?? 0)));
});

// POST /admin/dsos
adminDsosRouter.post("/", async (req, res) => {
  const parsed = DsoCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return;
  }
  const d = parsed.data;
  let owner: { id: string; email: string } | null = null;
  if (d.ownerEmail) {
    owner = await resolveOwner(res, d.ownerEmail);
    if (!owner) return;
  }
  const { data, error } = await supabase
    .from("dsos").insert({ ...dsoRow(d), owner_id: owner?.id ?? null }).select(DSO_COLS).single();
  if (error || !data) { res.status(500).json({ error: "Failed to create DSO" }); return; }
  res.status(201).json(dsoOut(data, owner?.email ?? null, 0));
});

// PUT /admin/dsos/:id
adminDsosRouter.put("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const parsed = DsoUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return;
  }
  const d = parsed.data;
  const update = dsoRow(d);
  let owner: { id: string; email: string } | null = null;
  if (d.ownerEmail === "") update.owner_id = null;
  else if (d.ownerEmail) {
    owner = await resolveOwner(res, d.ownerEmail, req.params.id);
    if (!owner) return;
    update.owner_id = owner.id;
  }
  if (Object.keys(update).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }

  const { data, error } = await supabase
    .from("dsos").update(update).eq("id", req.params.id).select(DSO_COLS).maybeSingle();
  if (error) { res.status(500).json({ error: "Failed to update DSO" }); return; }
  if (!data) { res.status(404).json({ error: "DSO not found", code: "NOT_FOUND" }); return; }

  let ownerEmail = owner?.email ?? null;
  const [ownerRes, cohortRes] = await Promise.all([
    !ownerEmail && data.owner_id
      ? supabase.from("users").select("email").eq("id", data.owner_id).maybeSingle()
      : Promise.resolve({ data: null as any }),
    supabase.from("cohorts").select("id", { count: "exact", head: true }).eq("dso_id", data.id),
  ]);
  if (!ownerEmail) ownerEmail = (ownerRes as any).data?.email ?? null;
  res.json(dsoOut(data, ownerEmail, (cohortRes as any).count ?? 0));
});

// GET /admin/dsos/:id/cohorts
adminDsosRouter.get("/:id/cohorts", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const { data, error } = await supabase
    .from("cohorts").select(COHORT_COLS).eq("dso_id", req.params.id).order("created_at", { ascending: false });
  if (error) { res.status(500).json({ error: "Failed to load cohorts" }); return; }
  const cohorts = (data ?? []) as any[];
  const members = await loadMembers(cohorts.map((c) => c.id));
  res.json(cohorts.map((c) => cohortOut(c, members.get(c.id) ?? [])));
});

// POST /admin/dsos/:id/cohorts
const CohortCreateSchema = z.object({
  programTitle: z.string().trim().min(1, "Program title is required").max(LIMITS.short),
  destination: optStr(LIMITS.short),
  dates: optStr(LIMITS.short),
  programId: z.string().uuid().nullable().optional(),
}).strict();
const CohortUpdateSchema = CohortCreateSchema.partial();

function cohortRow(d: z.infer<typeof CohortUpdateSchema>) {
  const row: Record<string, unknown> = {};
  if (d.programTitle !== undefined) row.program_title = d.programTitle;
  if (d.destination !== undefined) row.destination = nullIfEmpty(d.destination);
  if (d.dates !== undefined) row.dates = nullIfEmpty(d.dates);
  if (d.programId !== undefined) row.program_id = d.programId;
  return row;
}

adminDsosRouter.post("/:id/cohorts", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const parsed = CohortCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return;
  }
  const { data, error } = await supabase
    .from("cohorts").insert({ ...cohortRow(parsed.data), dso_id: req.params.id }).select(COHORT_COLS).single();
  if (error?.code === "23503") { res.status(404).json({ error: "DSO or program not found", code: "NOT_FOUND" }); return; }
  if (error || !data) { res.status(500).json({ error: "Failed to create cohort" }); return; }
  res.status(201).json(cohortOut(data, []));
});

// ── Cohorts ──────────────────────────────────────────────────────────────────
// PUT /admin/cohorts/:id
adminCohortsRouter.put("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const parsed = CohortUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return;
  }
  const update = cohortRow(parsed.data);
  if (Object.keys(update).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }
  const { data, error } = await supabase
    .from("cohorts").update(update).eq("id", req.params.id).select(COHORT_COLS).maybeSingle();
  if (error?.code === "23503") { res.status(404).json({ error: "Program not found", code: "NOT_FOUND" }); return; }
  if (error) { res.status(500).json({ error: "Failed to update cohort" }); return; }
  if (!data) { res.status(404).json({ error: "Cohort not found", code: "NOT_FOUND" }); return; }
  const members = await loadMembers([data.id]);
  res.json(cohortOut(data, members.get(data.id) ?? []));
});

// DELETE /admin/cohorts/:id  (cohort_members cascade in the DB)
adminCohortsRouter.delete("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const { error } = await supabase.from("cohorts").delete().eq("id", req.params.id);
  if (error) { res.status(500).json({ error: "Failed to delete cohort" }); return; }
  res.status(204).end();
});

// POST /admin/cohorts/:id/members  { email }
const MemberAddSchema = z.object({ email: z.string().trim().max(LIMITS.email).email() }).strict();

adminCohortsRouter.post("/:id/members", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const parsed = MemberAddSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return;
  }
  const { data: user } = await supabase
    .from("users").select("id, first_name, last_name, email, role").ilike("email", escapeLike(parsed.data.email)).maybeSingle();
  if (!user) { res.status(404).json({ error: "No user with that email", code: "USER_NOT_FOUND" }); return; }
  if (user.role !== "dentist") { res.status(400).json({ error: "That user is not a dentist", code: "NOT_DENTIST" }); return; }

  const { data: existing } = await supabase
    .from("cohort_members").select("id").eq("cohort_id", req.params.id).eq("user_id", user.id).maybeSingle();
  if (existing) { res.status(409).json({ error: "Already a member of this cohort", code: "ALREADY_MEMBER" }); return; }

  const bookingId = await findCurrentBookingId(user.id);
  const { data: member, error } = await supabase
    .from("cohort_members")
    .insert({ cohort_id: req.params.id, user_id: user.id, booking_id: bookingId })
    .select(MEMBER_COLS).single();
  if (error?.code === "23503") { res.status(404).json({ error: "Cohort not found", code: "NOT_FOUND" }); return; }
  if (error || !member) { res.status(500).json({ error: "Failed to add member" }); return; }
  res.status(201).json(memberOut(member, user));
});

// ── Cohort members ───────────────────────────────────────────────────────────
// DELETE /admin/cohort-members/:id
adminCohortMembersRouter.delete("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) return badId(res);
  const { error } = await supabase.from("cohort_members").delete().eq("id", req.params.id);
  if (error) { res.status(500).json({ error: "Failed to remove member" }); return; }
  res.status(204).end();
});

// ── Associate requests (needs migration 0006) ────────────────────────────────
const REQ_COLS = "id, dso_id, cohort_id, associates, note, status, admin_notes, created_at, decided_at";
const StatusQuery = z.object({ status: z.enum(["pending", "approved", "rejected"]).optional() });

function normAssociates(raw: unknown): { name: string; email: string }[] {
  if (!Array.isArray(raw)) return [];
  const out: { name: string; email: string }[] = [];
  for (const a of raw) {
    const email = typeof a?.email === "string" ? a.email.trim().toLowerCase() : "";
    if (!email) continue;
    out.push({ name: typeof a?.name === "string" ? a.name : "", email });
  }
  return out;
}

// GET /admin/associate-requests?status=
adminAssociateRequestsRouter.get("/", async (req, res) => {
  const q = StatusQuery.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid status" }); return; }
  let query = supabase.from("dso_associate_requests").select(REQ_COLS).order("created_at", { ascending: false }).limit(200);
  if (q.data.status) query = query.eq("status", q.data.status);
  const { data, error } = await query;
  if (error) {
    if (isMissingSchema(error)) { res.json({ items: [], notInstalled: true }); return; }
    res.status(500).json({ error: "Failed to load requests" }); return;
  }
  const rows = (data ?? []) as any[];
  if (rows.length === 0) { res.json({ items: [] }); return; }

  const dsoIds = [...new Set(rows.map((r) => r.dso_id).filter(Boolean))];
  const cohortIds = [...new Set(rows.map((r) => r.cohort_id).filter(Boolean))];
  const [dsos, cohorts] = await Promise.all([
    supabase.from("dsos").select("id, name").in("id", dsoIds),
    cohortIds.length ? supabase.from("cohorts").select("id, program_title").in("id", cohortIds) : Promise.resolve({ data: [] as any[] }),
  ]);
  const dsoName = new Map<string, string>(((dsos.data ?? []) as any[]).map((d) => [d.id, d.name]));
  const cohortTitle = new Map<string, string>(((cohorts.data ?? []) as any[]).map((c) => [c.id, c.program_title]));

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      dsoId: r.dso_id,
      dsoName: dsoName.get(r.dso_id) ?? null,
      cohortId: r.cohort_id ?? null,
      cohortTitle: r.cohort_id ? cohortTitle.get(r.cohort_id) ?? null : null,
      associates: normAssociates(r.associates),
      note: r.note ?? null,
      status: r.status,
      adminNotes: r.admin_notes ?? null,
      createdAt: r.created_at,
      decidedAt: r.decided_at ?? null,
    })),
  });
});

async function loadPendingRequest(req: any, res: any): Promise<any | null> {
  if (!uuid.safeParse(req.params.id).success) { badId(res); return null; }
  const { data, error } = await supabase
    .from("dso_associate_requests").select(REQ_COLS).eq("id", req.params.id).maybeSingle();
  if (error) {
    if (isMissingSchema(error)) migrationRequired(res);
    else res.status(500).json({ error: "Failed to load request" });
    return null;
  }
  if (!data) { res.status(404).json({ error: "Request not found", code: "NOT_FOUND" }); return null; }
  if (data.status !== "pending") {
    res.status(409).json({ error: "Request has already been decided", code: "NOT_PENDING" }); return null;
  }
  return data;
}

// PUT /admin/associate-requests/:id/approve  { cohortId? }
const ApproveSchema = z.object({ cohortId: z.string().uuid().optional() }).strict();

adminAssociateRequestsRouter.put("/:id/approve", async (req, res) => {
  const parsed = ApproveSchema.safeParse(req.body ?? {});
  if (!parsed.success) { res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return; }
  const request = await loadPendingRequest(req, res);
  if (!request) return;
  const cohortId: string | null = parsed.data.cohortId ?? request.cohort_id ?? null;
  if (!cohortId) { res.status(400).json({ error: "Choose a cohort first", code: "NO_COHORT" }); return; }
  // The cohort must exist and belong to the requesting DSO (an admin-picked id could point elsewhere).
  const { data: cohort } = await supabase.from("cohorts").select("id, dso_id").eq("id", cohortId).maybeSingle();
  if (!cohort || cohort.dso_id !== request.dso_id) {
    res.status(400).json({ error: "That cohort does not belong to this DSO", code: "COHORT_MISMATCH" }); return;
  }

  const associates = normAssociates(request.associates);
  const emails = [...new Set(associates.map((a) => a.email))];
  const added: string[] = [], notFound: string[] = [], alreadyMember: string[] = [];

  if (emails.length) {
    // users.email is stored lowercase (Supabase Auth normalises it), so an exact IN match is enough.
    const { data: found } = await supabase.from("users").select("id, email, role").in("email", emails);
    const dentists = new Map<string, string>(); // email -> user id
    for (const u of (found ?? []) as any[]) if (u.role === "dentist") dentists.set(String(u.email).toLowerCase(), u.id);

    const ids = [...dentists.values()];
    const memberIds = new Set<string>();
    if (ids.length) {
      const { data: members } = await supabase
        .from("cohort_members").select("user_id").eq("cohort_id", cohortId).in("user_id", ids);
      for (const m of (members ?? []) as any[]) memberIds.add(m.user_id);
    }

    const toAdd: { email: string; userId: string }[] = [];
    for (const email of emails) {
      const userId = dentists.get(email);
      if (!userId) notFound.push(email);
      else if (memberIds.has(userId)) alreadyMember.push(email);
      else toAdd.push({ email, userId });
    }

    if (toAdd.length) {
      // One bookings query for all new members; newest non-cancelled booking per user.
      const { data: bookings } = await supabase
        .from("bookings").select("id, user_id")
        .in("user_id", toAdd.map((t) => t.userId))
        .in("status", ["booked", "active", "pending", "completed"])
        .order("created_at", { ascending: false });
      const bookingByUser = new Map<string, string>();
      for (const b of (bookings ?? []) as any[]) if (!bookingByUser.has(b.user_id)) bookingByUser.set(b.user_id, b.id);

      const { error } = await supabase.from("cohort_members").insert(
        toAdd.map((t) => ({ cohort_id: cohortId, user_id: t.userId, booking_id: bookingByUser.get(t.userId) ?? null })),
      );
      if (error) {
        if (error.code === "23503") { res.status(404).json({ error: "Cohort not found", code: "NOT_FOUND" }); return; }
        res.status(500).json({ error: "Failed to add members" }); return;
      }
      added.push(...toAdd.map((t) => t.email));
    }
  }

  const { error: markErr } = await supabase
    .from("dso_associate_requests")
    .update({ status: "approved", cohort_id: cohortId, decided_at: new Date().toISOString() })
    .eq("id", request.id).eq("status", "pending");
  if (markErr) { res.status(500).json({ error: "Members were added but the request could not be marked approved" }); return; }

  res.json({ added, notFound, alreadyMember });
});

// PUT /admin/associate-requests/:id/reject  { reason? }
const RejectSchema = z.object({ reason: z.string().trim().max(1000).optional() }).strict();

adminAssociateRequestsRouter.put("/:id/reject", async (req, res) => {
  const parsed = RejectSchema.safeParse(req.body ?? {});
  if (!parsed.success) { res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return; }
  const request = await loadPendingRequest(req, res);
  if (!request) return;
  const { error } = await supabase
    .from("dso_associate_requests")
    .update({ status: "rejected", admin_notes: parsed.data.reason || null, decided_at: new Date().toISOString() })
    .eq("id", request.id).eq("status", "pending");
  if (error) { res.status(500).json({ error: "Failed to reject request" }); return; }
  res.json({ id: request.id, status: "rejected" });
});
