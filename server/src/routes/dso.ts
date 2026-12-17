import { Router } from "express";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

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