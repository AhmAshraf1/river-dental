// src/routes/adminEnquiries.ts — mounted (admin only) at /admin/enquiries.
// DSO consultation requests and contact messages with triage status (migration 0006 adds
// status / admin_notes; until then lists fall back to status "new" with notInstalled: true).
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { isMissingSchema, migrationRequired } from "../lib/migration";

export const adminEnquiriesRouter = Router();
adminEnquiriesRouter.use(authenticate as any);
adminEnquiriesRouter.use(requireRole("admin") as any);

const STATUSES = ["new", "contacted", "closed"] as const;
const StatusQuery = z.object({ status: z.enum(STATUSES).optional() });

const DSO_BASE = "id, org_name, contact_name, contact_role, email, phone, location_count, associate_count, specialty_focus, timeline, budget, preferred_destination, additional_notes, terms_accepted_at, terms_version, created_at";
const CONTACT_BASE = "id, full_name, email, phone, subject, message, created_at";
const DSO_COLS = `${DSO_BASE}, status, admin_notes`;
const CONTACT_COLS = `${CONTACT_BASE}, user_id, booking_id, status, admin_notes`;

const dsoOut = (r: any) => ({
  id: r.id,
  orgName: r.org_name,
  contactName: r.contact_name ?? null,
  contactRole: r.contact_role ?? null,
  email: r.email,
  phone: r.phone ?? null,
  locationCount: r.location_count ?? null,
  associateCount: r.associate_count ?? null,
  specialtyFocus: r.specialty_focus ?? null,
  timeline: r.timeline ?? null,
  budget: r.budget ?? null,
  preferredDestination: r.preferred_destination ?? null,
  additionalNotes: r.additional_notes ?? null,
  termsAcceptedAt: r.terms_accepted_at ?? null,
  termsVersion: r.terms_version ?? null,
  status: r.status ?? "new",
  adminNotes: r.admin_notes ?? null,
  createdAt: r.created_at,
});

const contactOut = (r: any) => ({
  id: r.id,
  name: r.full_name,
  email: r.email,
  phone: r.phone ?? null,
  subject: r.subject ?? null,
  message: r.message ?? null,
  userId: r.user_id ?? null,
  bookingId: r.booking_id ?? null,
  status: r.status ?? "new",
  adminNotes: r.admin_notes ?? null,
  createdAt: r.created_at,
});

type Kind = { table: string; full: string; base: string; out: (r: any) => Record<string, unknown> };
const KINDS: Record<"dso" | "contact", Kind> = {
  dso:     { table: "dso_consultations", full: DSO_COLS,     base: DSO_BASE,     out: dsoOut },
  contact: { table: "contact_messages",  full: CONTACT_COLS, base: CONTACT_BASE, out: contactOut },
};

async function listKind(kind: "dso" | "contact", req: any, res: any) {
  const q = StatusQuery.safeParse(req.query);
  if (!q.success) { res.status(400).json({ error: "Invalid status" }); return; }
  const k = KINDS[kind];

  let query = supabase.from(k.table).select(k.full).order("created_at", { ascending: false }).limit(300);
  if (q.data.status) query = query.eq("status", q.data.status);
  const { data, error } = await query;
  if (!error) { res.json({ items: ((data ?? []) as any[]).map(k.out) }); return; }
  if (!isMissingSchema(error)) { res.status(500).json({ error: "Failed to load enquiries" }); return; }

  // Migration 0006 not run: serve the legacy columns, everything counts as "new".
  if (q.data.status && q.data.status !== "new") { res.json({ items: [], notInstalled: true }); return; }
  const { data: legacy, error: legacyErr } = await supabase
    .from(k.table).select(k.base).order("created_at", { ascending: false }).limit(300);
  if (legacyErr) {
    if (isMissingSchema(legacyErr)) { res.json({ items: [], notInstalled: true }); return; }
    res.status(500).json({ error: "Failed to load enquiries" }); return;
  }
  res.json({ items: ((legacy ?? []) as any[]).map(k.out), notInstalled: true });
}

// GET /admin/enquiries/dso?status=
adminEnquiriesRouter.get("/dso", (req, res) => listKind("dso", req, res));
// GET /admin/enquiries/contact?status=
adminEnquiriesRouter.get("/contact", (req, res) => listKind("contact", req, res));

// PUT /admin/enquiries/:kind/:id  { status?, adminNotes? }
const UpdateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
}).strict();

adminEnquiriesRouter.put("/:kind/:id", async (req, res) => {
  const kind = req.params.kind as string;
  if (kind !== "dso" && kind !== "contact") { res.status(400).json({ error: "Invalid kind" }); return; }
  if (!z.string().uuid().safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = UpdateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return; }
  const update: Record<string, unknown> = {};
  if (parsed.data.status !== undefined) update.status = parsed.data.status;
  if (parsed.data.adminNotes !== undefined) update.admin_notes = parsed.data.adminNotes || null;
  if (Object.keys(update).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }
  update.updated_at = new Date().toISOString();

  const k = KINDS[kind];
  const { data, error } = await supabase.from(k.table).update(update).eq("id", req.params.id).select(k.full).maybeSingle();
  if (error) {
    if (isMissingSchema(error)) migrationRequired(res);
    else res.status(500).json({ error: "Failed to update enquiry" });
    return;
  }
  if (!data) { res.status(404).json({ error: "Enquiry not found", code: "NOT_FOUND" }); return; }
  res.json(k.out(data));
});
