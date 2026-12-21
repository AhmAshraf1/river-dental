// src/routes/providerApplications.ts
//
// Provider onboarding.
//  - providerApplicationsRouter       → mounted at /provider-applications (public)
//  - adminProviderApplicationsRouter  → mounted at /admin/provider-applications (admin only)
//
// Photos / agreement documents never pass through this API: the browser
// asks for short-lived signed upload URLs, uploads straight to the private
// `provider-media` Storage bucket, then submits the resulting paths.
import { Router } from "express";
import { randomUUID } from "crypto";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";
import { requireTurnstile } from "../lib/turnstile";
import { PROVIDER_TERMS_VERSION } from "../lib/terms";
import { authenticate } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { isMissingSchema, migrationRequired } from "../lib/migration";

export const providerApplicationsRouter = Router();
export const adminProviderApplicationsRouter = Router();

const BUCKET = "provider-media";
const MAX_PHOTOS = 12;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const phoneRegex = /^\+?[0-9 ()-]{8,20}$/;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ...IMAGE_TYPES,
];

// ─────────────────────────────────────────────
// POST /provider-applications/upload-url
// Body: { files: [{ kind: 'photo' | 'agreement', name, type, size }] }
// Returns signed upload targets: { batchId, uploads: [{ index, path, token }] }
// ─────────────────────────────────────────────
const UploadRequestSchema = z.object({
  files: z.array(z.object({
    kind: z.enum(["photo", "agreement"]),
    name: z.string().min(1).max(200),
    type: z.string().min(1),
    size: z.number().int().positive().max(MAX_FILE_BYTES, "Files must be 5MB or smaller"),
  })).min(1).max(MAX_PHOTOS + 1),
});

providerApplicationsRouter.post("/upload-url", async (req, res) => {
  const parsed = UploadRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { files } = parsed.data;
  const photos = files.filter(f => f.kind === "photo");
  const agreements = files.filter(f => f.kind === "agreement");

  if (photos.length > MAX_PHOTOS)  { res.status(400).json({ error: `Maximum ${MAX_PHOTOS} photos allowed` }); return; }
  if (agreements.length > 1)       { res.status(400).json({ error: "Only one agreement document allowed" }); return; }
  if (photos.some(f => !IMAGE_TYPES.includes(f.type))) {
    res.status(400).json({ error: "Photos must be JPG, PNG or WebP images" });
    return;
  }
  if (agreements.some(f => !DOC_TYPES.includes(f.type))) {
    res.status(400).json({ error: "Agreement must be a PDF, Word document or image" });
    return;
  }

  const batchId = randomUUID();
  const uploads: { index: number; path: string; token: string }[] = [];

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const safeName = f.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const path = `applications/${batchId}/${f.kind}-${i}-${safeName}`;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      console.error("[provider-applications] signed upload error:", error?.message);
      res.status(500).json({ error: "Could not prepare file upload" });
      return;
    }
    uploads.push({ index: i, path: data.path, token: data.token });
  }

  res.json({ batchId, uploads });
});

// ─────────────────────────────────────────────
// POST /provider-applications
// ─────────────────────────────────────────────
const optStr = z.string().trim().optional().transform(v => (v ? v : undefined));
const optInt = (min: number) =>
  z.preprocess(
    v => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().min(min).optional(),
  );
const optUrl = z.string().trim().optional().transform(v => (v ? v : undefined))
  .refine(v => v === undefined || /^https?:\/\/.+/i.test(v), "Must be a valid URL starting with http(s)://");

const ApplicationSchema = z.object({
  legalName:      z.string().trim().min(1, "Legal name is required"),
  tradingName:    optStr,
  providerType:   z.enum(["International Speaker", "Training Center"]),

  street:         z.string().trim().min(1, "Street address is required"),
  city:           z.string().trim().min(1, "City is required"),
  country:        z.string().trim().min(1, "Country is required"),
  mapsLink:       optUrl,
  branches:       optInt(1),

  crNumber:       z.string().trim().min(1, "Registration number is required"),
  licenseNumber:  optStr,

  chairs:         z.coerce.number().int().min(1, "Number of chairs is required"),
  traineeCapacity: optInt(0),

  specialties:    z.array(z.string().trim().min(1)).min(1, "Select at least one speciality"),
  specialtyOther: optStr,

  quoteTime:      z.enum(["2h", "24h", "48h", "3-5d"]),

  accreditations: z.array(z.string().trim().min(1)).default([]),
  accreditationOther: optStr,

  contactPerson:  optStr,
  contactRole:    optStr,
  agreeTerms:     z.literal(true, { error: "You must accept the Terms and Conditions" }),

  email:          z.string().trim().email("Valid email required"),
  phone:          z.string().trim().min(1, "Phone required").regex(phoneRegex, "Valid phone required"),
  website:        optUrl,
  hours:          optStr,
  languages:      optStr,
  yearsOperating: optInt(0),
  notes:          optStr,

  mediaPaths:     z.array(z.string()).max(MAX_PHOTOS).default([]),
  agreementPath:  optStr,

  turnstileToken: z.string().max(2048).nullish(),
});

function validStoragePath(p: string) {
  return /^applications\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/.test(p) && !p.includes("..");
}

providerApplicationsRouter.post("/", async (req, res) => {
  if (!(await requireTurnstile(req, res))) return;

  const parsed = ApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const d = parsed.data;

  if (d.mediaPaths.some(p => !validStoragePath(p)) || (d.agreementPath && !validStoragePath(d.agreementPath))) {
    res.status(400).json({ error: "Invalid uploaded file reference" });
    return;
  }

  const email = d.email.toLowerCase();

  // Block duplicate in-flight applications from the same email
  const { data: duplicate } = await supabase
    .from("provider_applications")
    .select("id")
    .eq("email", email)
    .in("status", ["pending_review", "in_discussion"])
    .limit(1)
    .maybeSingle();

  if (duplicate) {
    res.status(409).json({ error: "An application for this email is already under review." });
    return;
  }

  const { data: app, error } = await supabase
    .from("provider_applications")
    .insert({
      legal_name:          d.legalName,
      trading_name:        d.tradingName ?? null,
      provider_type:       d.providerType,
      street:              d.street,
      city:                d.city,
      country:             d.country,
      maps_link:           d.mapsLink ?? null,
      branches:            d.branches ?? 1,
      cr_number:           d.crNumber,
      license_number:      d.licenseNumber ?? null,
      chairs:              d.chairs,
      trainee_capacity:    d.traineeCapacity ?? null,
      specialties:         d.specialties,
      specialty_other:     d.specialtyOther ?? null,
      quote_turnaround:    d.quoteTime,
      media_paths:         d.mediaPaths,
      accreditations:      d.accreditations,
      accreditation_other: d.accreditationOther ?? null,
      contact_person:      d.contactPerson ?? null,
      contact_role:        d.contactRole ?? null,
      agreement_path:      d.agreementPath ?? null,
      agreement_accepted:  true,
      agreement_accepted_at: new Date().toISOString(),
      agreement_version:   PROVIDER_TERMS_VERSION,
      email,
      phone:               d.phone,
      website:             d.website ?? null,
      operating_hours:     d.hours ?? null,
      languages:           d.languages ?? null,
      years_operating:     d.yearsOperating ?? null,
      notes:               d.notes ?? null,
      status:              "pending_review",
    })
    .select("id")
    .single();

  if (error || !app) {
    console.error("[provider-applications] insert error:", error);
    res.status(500).json({ error: "Failed to save application" });
    return;
  }

  const reference = `RDP-${app.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;

  const applicantMail = templates.providerApplicationReceived(d.contactPerson ?? d.legalName, reference);
  const adminMail = templates.adminNewProviderApplication({
    name: d.legalName,
    type: d.providerType,
    location: `${d.city}, ${d.country}`,
    specialties: d.specialties.join(", "),
    email,
    phone: d.phone,
    reference,
  });

  await Promise.all([
    sendEmail({ to: email, ...applicantMail }),
    sendEmail({ to: process.env.ADMIN_EMAIL ?? "", ...adminMail }),
  ]);

  res.status(201).json({ id: app.id, reference, status: "pending_review" });
});

// ═══════════════════════════════════════════════════════════
// ADMIN
// ═══════════════════════════════════════════════════════════
adminProviderApplicationsRouter.use(authenticate as any);
adminProviderApplicationsRouter.use(requireRole("admin") as any);

// GET /admin/provider-applications?status=
adminProviderApplicationsRouter.get("/", async (req, res) => {
  const { status } = req.query;

  let query = supabase
    .from("provider_applications")
    .select("*")
    .order("submitted_at", { ascending: false });

  if (status) query = query.eq("status", status as string);

  const { data, error } = await query;
  if (error) { res.status(500).json({ error: error.message }); return; }

  res.json(data);
});

// ── Provider profile change requests ────────────────────────
// Registered before the `/:id/...` routes so "change-requests" is never read as an :id.
const CR_STATUSES = ["pending", "approved", "rejected"] as const;
// request key -> providers column
const CR_FIELD_COLUMNS: Record<string, string> = {
  contactName: "contact_name",
  contactRole: "contact_role",
  email: "email",
  phone: "phone",
  country: "country",
  specialties: "specialties",
};

function currentValues(changes: Record<string, any>, provider: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!provider) return out;
  for (const key of Object.keys(changes ?? {})) {
    if (CR_FIELD_COLUMNS[key]) out[key] = provider[CR_FIELD_COLUMNS[key]] ?? null;
    else if (key === "payoutDetailsReady") out[key] = provider.payout_details_status === "complete";
  }
  return out;
}

// GET /admin/provider-applications/change-requests?status=
adminProviderApplicationsRouter.get("/change-requests", async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : "";
  if (status && !(CR_STATUSES as readonly string[]).includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  let query = supabase
    .from("provider_change_requests")
    .select("id, provider_id, changes, status, admin_notes, created_at, decided_at")
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) {
    if (isMissingSchema(error)) { res.json({ items: [], notInstalled: true }); return; }
    res.status(500).json({ error: error.message });
    return;
  }

  const rows = (data ?? []) as any[];
  const ids = [...new Set(rows.map((r) => r.provider_id).filter(Boolean))];
  const { data: providers } = ids.length
    ? await supabase.from("providers").select("id, name, contact_name, contact_role, email, phone, country, specialties, payout_details_status").in("id", ids)
    : { data: [] as any[] };
  const byId = new Map<string, any>(((providers ?? []) as any[]).map((p) => [p.id, p]));

  res.json({
    items: rows.map((r) => {
      const p = byId.get(r.provider_id);
      return {
        id: r.id,
        providerId: r.provider_id,
        providerName: p?.name ?? null,
        changes: r.changes ?? {},
        current: currentValues(r.changes ?? {}, p),
        status: r.status,
        adminNotes: r.admin_notes ?? null,
        createdAt: r.created_at,
        decidedAt: r.decided_at ?? null,
      };
    }),
  });
});

// PUT /admin/provider-applications/change-requests/:id/approve
adminProviderApplicationsRouter.put("/change-requests/:id/approve", async (req, res) => {
  const { data: cr, error: crErr } = await supabase
    .from("provider_change_requests")
    .select("id, provider_id, changes, status")
    .eq("id", req.params.id)
    .maybeSingle();
  if (crErr) {
    if (isMissingSchema(crErr)) { migrationRequired(res); return; }
    res.status(500).json({ error: crErr.message });
    return;
  }
  if (!cr) { res.status(404).json({ error: "Change request not found" }); return; }
  if (cr.status !== "pending") { res.status(409).json({ error: "Change request is not pending" }); return; }

  const { data: provider } = await supabase
    .from("providers")
    .select("id, profile_completion")
    .eq("id", cr.provider_id)
    .maybeSingle();
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const changes = (cr.changes ?? {}) as Record<string, any>;
  const patch: Record<string, unknown> = {};
  for (const [key, col] of Object.entries(CR_FIELD_COLUMNS)) {
    if (changes[key] !== undefined && changes[key] !== null) patch[col] = changes[key];
  }
  if (changes.payoutDetailsReady === true) {
    patch.payout_details_status = "complete";
    patch.profile_completion = { ...(provider.profile_completion ?? {}), payout_details: true };
  }
  // Claim the request first (pending -> approved) so a concurrent reject can't
  // leave changes applied on a request marked rejected.
  const { data, error } = await supabase
    .from("provider_change_requests")
    .update({ status: "approved", decided_at: new Date().toISOString() })
    .eq("id", cr.id)
    .eq("status", "pending")
    .select("id, status, decided_at")
    .maybeSingle();
  if (error) { res.status(500).json({ error: error.message }); return; }
  if (!data) { res.status(409).json({ error: "Change request is not pending" }); return; }

  if (Object.keys(patch).length > 0) {
    const { error: upErr } = await supabase.from("providers").update(patch).eq("id", cr.provider_id);
    if (upErr) {
      // Put the request back so it can be retried
      await supabase.from("provider_change_requests").update({ status: "pending", decided_at: null }).eq("id", cr.id);
      res.status(500).json({ error: upErr.message });
      return;
    }
  }
  res.json({ id: data.id, status: "approved", decidedAt: data.decided_at, applied: Object.keys(patch) });
});

// PUT /admin/provider-applications/change-requests/:id/reject  { reason? }
const RejectChangeSchema = z.object({ reason: z.string().trim().max(1000).optional() });

adminProviderApplicationsRouter.put("/change-requests/:id/reject", async (req, res) => {
  const parsed = RejectChangeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const { data: cr, error: crErr } = await supabase
    .from("provider_change_requests")
    .select("id, status")
    .eq("id", req.params.id)
    .maybeSingle();
  if (crErr) {
    if (isMissingSchema(crErr)) { migrationRequired(res); return; }
    res.status(500).json({ error: crErr.message });
    return;
  }
  if (!cr) { res.status(404).json({ error: "Change request not found" }); return; }
  if (cr.status !== "pending") { res.status(409).json({ error: "Change request is not pending" }); return; }

  const { data, error } = await supabase
    .from("provider_change_requests")
    .update({ status: "rejected", admin_notes: parsed.data.reason || null, decided_at: new Date().toISOString() })
    .eq("id", cr.id)
    .eq("status", "pending")
    .select("id, status, decided_at")
    .maybeSingle();
  if (error) { res.status(500).json({ error: error.message }); return; }
  if (!data) { res.status(409).json({ error: "Change request is not pending" }); return; }
  res.json({ id: data.id, status: "rejected", decidedAt: data.decided_at });
});

// GET /admin/provider-applications/:id/files — signed download URLs (1 hour)
adminProviderApplicationsRouter.get("/:id/files", async (req, res) => {
  const { data: app } = await supabase
    .from("provider_applications")
    .select("media_paths, agreement_path")
    .eq("id", req.params.id)
    .single();

  if (!app) { res.status(404).json({ error: "Application not found" }); return; }

  const sign = async (path: string) => {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  };

  const photos = (await Promise.all((app.media_paths ?? []).map(sign))).filter(Boolean);
  const agreement = app.agreement_path ? await sign(app.agreement_path) : null;

  res.json({ photos, agreement });
});

// PUT /admin/provider-applications/:id/status
const StatusSchema = z.object({
  status: z.enum(["pending_review", "in_discussion", "approved", "declined"]),
  admin_notes: z.string().max(2000).optional(),
});

adminProviderApplicationsRouter.put("/:id/status", async (req, res) => {
  const parsed = StatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("provider_applications")
    .select("*")
    .eq("id", req.params.id)
    .single();

  if (!existing) { res.status(404).json({ error: "Application not found" }); return; }
  if (existing.status === "approved" && parsed.data.status === "approved") {
    res.status(409).json({ error: "Application is already approved" });
    return;
  }

  let providerId: string | null = existing.provider_id ?? null;

  // On approval, create the provider record the dashboard reads from
  if (parsed.data.status === "approved" && !providerId) {
    const { data: ownerUser } = await supabase
      .from("users")
      .select("id")
      .ilike("email", existing.email)
      .eq("role", "provider")
      .maybeSingle();

    const extra = (existing.specialty_other ?? "")
      .split(",").map((s: string) => s.trim()).filter(Boolean);

    const { data: provider, error: providerError } = await supabase
      .from("providers")
      .insert({
        owner_id:   ownerUser?.id ?? null,
        name:       existing.trading_name || existing.legal_name,
        type:       existing.provider_type === "Training Center" ? "institution" : "solo",
        specialties: [...(existing.specialties ?? []), ...extra],
        country:    existing.country,
        contact_name: existing.contact_person,
        contact_role: existing.contact_role,
        email:      existing.email,
        phone:      existing.phone,
        verification_status: "pending",
        profile_completion: { credentials: false, facility: false, payout_details: false },
      })
      .select("id")
      .single();

    if (providerError || !provider) {
      console.error("[provider-applications] provider create failed:", providerError?.message);
      res.status(500).json({ error: "Could not create provider record" });
      return;
    }
    providerId = provider.id;
  }

  const { data, error } = await supabase
    .from("provider_applications")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.admin_notes !== undefined ? (parsed.data.admin_notes.trim() || null) : existing.admin_notes,
      provider_id: providerId,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) { res.status(500).json({ error: error.message }); return; }

  if (parsed.data.status === "approved" || parsed.data.status === "declined") {
    const tpl = templates.providerApplicationDecision(
      existing.contact_person || existing.legal_name,
      parsed.data.status,
      parsed.data.admin_notes,
    );
    sendEmail({ to: existing.email, ...tpl }).catch(err => console.error("[provider-applications] notify error:", err));
  }

  res.json(data);
});
