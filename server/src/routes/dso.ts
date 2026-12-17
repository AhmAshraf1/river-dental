import { Router } from "express";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { z } from "zod";
import { nameRegex } from "../lib/validators";
import { isMissingSchema, migrationRequired } from "../lib/migration";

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
      booking_id,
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
          bookingId:  m.booking_id ?? null,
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
// GET /dso/certificates
// Certificates for every booking in this DSO's cohorts:
// [{ bookingId, certificateId, issuedAt, ceCredits }]
// ─────────────────────────────────────────────
dsoRouter.get("/certificates", async (req: AuthRequest, res) => {
  const { data: dso } = await supabase
    .from("dsos")
    .select("id")
    .eq("owner_id", req.user!.id)
    .single();

  if (!dso) {
    res.status(404).json({ error: "DSO profile not found" });
    return;
  }

  const { data: cohorts, error: cohortError } = await supabase
    .from("cohorts")
    .select("id")
    .eq("dso_id", dso.id);

  if (cohortError) { res.status(500).json({ error: cohortError.message }); return; }
  const cohortIds = (cohorts ?? []).map((c: any) => c.id);
  if (cohortIds.length === 0) { res.json([]); return; }

  // ONE query for members
  const { data: members, error: memberError } = await supabase
    .from("cohort_members")
    .select("booking_id")
    .in("cohort_id", cohortIds);

  if (memberError) { res.status(500).json({ error: memberError.message }); return; }
  const bookingIds = [...new Set((members ?? []).map((m: any) => m.booking_id).filter(Boolean))];
  if (bookingIds.length === 0) { res.json([]); return; }

  // ONE query for certificates
  const { data: certs, error: certError } = await supabase
    .from("certificates")
    .select("id, booking_id, issued_at, ce_credits")
    .in("booking_id", bookingIds);

  if (certError) { res.status(500).json({ error: certError.message }); return; }

  res.json((certs ?? []).map((c: any) => ({
    bookingId:     c.booking_id,
    certificateId: c.id,
    issuedAt:      c.issued_at,
    ceCredits:     c.ce_credits,
  })));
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

// ─────────────────────────────────────────────
// Associate requests (dso_associate_requests, migration 0006)
// ─────────────────────────────────────────────
const AssociateRequestSchema = z.object({
  cohortId: z.string().uuid().nullish(),
  associates: z.array(z.object({
    name:  z.string().trim().min(1).max(120).regex(nameRegex, "Enter a valid name"),
    email: z.string().trim().toLowerCase().email().max(254),
  })).min(1).max(50),
  note: z.string().trim().max(1000).nullish(),
}).superRefine((v, ctx) => {
  const seen = new Set<string>();
  v.associates.forEach((a, i) => {
    if (seen.has(a.email)) ctx.addIssue({ code: "custom", path: ["associates", i, "email"], message: "Duplicate email" });
    seen.add(a.email);
  });
});

// POST /dso/associate-requests
dsoRouter.post("/associate-requests", async (req: AuthRequest, res) => {
  const parsed = AssociateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const { cohortId, associates, note } = parsed.data;

  const { data: dso } = await supabase.from("dsos").select("id").eq("owner_id", req.user!.id).single();
  if (!dso) { res.status(404).json({ error: "DSO profile not found" }); return; }

  if (cohortId) {
    const { data: cohort } = await supabase
      .from("cohorts").select("id").eq("id", cohortId).eq("dso_id", dso.id).maybeSingle();
    if (!cohort) { res.status(400).json({ error: "Cohort not found for this DSO", code: "BAD_COHORT" }); return; }
  }

  const { data, error } = await supabase
    .from("dso_associate_requests")
    .insert({
      dso_id: dso.id,
      cohort_id: cohortId ?? null,
      requested_by: req.user!.id,
      associates,
      note: note || null,
      status: "pending",
    })
    .select("id, cohort_id, associates, note, status, created_at")
    .single();

  if (error) {
    if (isMissingSchema(error)) { migrationRequired(res); return; }
    res.status(500).json({ error: error.message });
    return;
  }
  if (!data) { res.status(500).json({ error: "Could not create request" }); return; }

  res.status(201).json({
    id: data.id, status: data.status, cohortId: data.cohort_id,
    associates: data.associates, note: data.note, createdAt: data.created_at,
  });
});

// GET /dso/associate-requests
dsoRouter.get("/associate-requests", async (req: AuthRequest, res) => {
  const { data: dso } = await supabase.from("dsos").select("id").eq("owner_id", req.user!.id).single();
  if (!dso) { res.status(404).json({ error: "DSO profile not found" }); return; }

  const { data: rows, error } = await supabase
    .from("dso_associate_requests")
    .select("id, cohort_id, associates, note, status, admin_notes, created_at, decided_at")
    .eq("dso_id", dso.id)
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingSchema(error)) { res.json({ items: [], notInstalled: true }); return; }
    res.status(500).json({ error: error.message });
    return;
  }

  const list = rows ?? [];
  const titles = new Map<string, string>();
  if (list.some((r: any) => r.cohort_id)) {
    const { data: cohorts } = await supabase.from("cohorts").select("id, program_title").eq("dso_id", dso.id);
    (cohorts ?? []).forEach((c: any) => titles.set(c.id, c.program_title));
  }

  res.json({
    items: list.map((r: any) => ({
      id: r.id,
      cohortId: r.cohort_id ?? null,
      cohortTitle: r.cohort_id ? titles.get(r.cohort_id) ?? null : null,
      associates: r.associates ?? [],
      note: r.note ?? null,
      status: r.status,
      adminNotes: r.admin_notes ?? null,
      createdAt: r.created_at,
      decidedAt: r.decided_at ?? null,
    })),
  });
});
