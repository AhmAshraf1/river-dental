import { Router } from "express";
import { z } from "zod";
import { keepAlive } from "../lib/keepAlive";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { requireTurnstile } from "../lib/turnstile";
import { DENTIST_TERMS_VERSION } from "../lib/terms";
import { nameRegex, phoneRegex, LIMITS } from "../lib/validators";

export const applicationsRouter = Router();

// GET /applications/me
// Returns the latest application for the authenticated dentist.
applicationsRouter.get(
  "/me",
  authenticate as any,
  requireRole("dentist") as any,
  async (req: AuthRequest, res) => {
    const { data, error } = await supabase
      .from("applications")
      .select("id, status, applied_at")
      .eq("user_id", req.user!.id)
      .order("applied_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    if (!data) {
      res.status(404).json({ error: "No application found" });
      return;
    }

    res.json(data);
  }
);

// ── Validation schema (mirrors Apply.tsx FormData) ──
const ApplicationSchema = z.object({
  firstName:         z.string().trim().min(1, "First name required").regex(nameRegex, "First name must contain letters only"),
  lastName:          z.string().trim().min(1, "Last name required").regex(nameRegex, "Last name must contain letters only"),
  email:             z.string().trim().max(LIMITS.email).email("Valid email required"),
  phone:             z.string().trim().min(1, "Phone required").regex(phoneRegex, "Valid phone required"),
  country:           z.string().trim().min(1, "Country required"),
  state:             z.string().optional(),
  type:              z.enum(["Dentist", "DSO"]),
  dsoName:           z.string().optional(),
  associateCount:    z.string().optional(),
  experience:        z.string().trim().min(1, "Experience level required"),
  procedureInterest: z.string().trim().min(1, "Procedure interest required"),
  caseDescription:   z.string().trim().min(10, "Case description required").max(LIMITS.long),
  destination:       z.string().trim().min(1, "Destination required"),
  dateStart:         z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((v) => !Number.isNaN(Date.parse(v)), "Date is invalid"),
  dateEnd:           z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((v) => !Number.isNaN(Date.parse(v)), "Date is invalid"),
  funded:            z.enum(["Self-funded", "Employer-funded"]),
  budget:            z.coerce.number().positive().max(1_000_000),
  currency:          z.enum(["USD","EUR","GBP","CAD","AUD","AED","SAR","EGP","MAD","TRY","MYR"]).default("USD"),
  additionalNotes:   z.string().max(LIMITS.long).optional(),
  agreeTerms:        z.literal(true, { error: "You must accept the Terms and Conditions" }),
  turnstileToken:    z.string().max(2048).nullish(),
  repCode:           z.string().trim().max(20).regex(/^[A-Za-z0-9-]+$/, "Invalid referral code").optional(), // from ?ref= query param
}).superRefine((d, ctx) => {
  if (d.type === "DSO") {
    if (!d.dsoName?.trim()) {
      ctx.addIssue({ code: "custom", path: ["dsoName"], message: "Organization name required" });
    }
    if (!d.associateCount?.trim()) {
      ctx.addIssue({ code: "custom", path: ["associateCount"], message: "Associate count required" });
    }
  }
  if (new Date(d.dateEnd) < new Date(d.dateStart)) {
    ctx.addIssue({ code: "custom", path: ["dateEnd"], message: "End date must be after start date" });
  }
});

// POST /applications
applicationsRouter.post("/", async (req, res) => {
  if (!(await requireTurnstile(req, res))) return;

  // 1. Merge body with optional ?ref= query param
  const payload = {
    ...req.body,
    repCode: req.body.repCode || req.query.ref,
  };

  // 2. Validate
  const parsed = ApplicationSchema.safeParse(payload);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;
  const authHeader = req.headers.authorization;
  let authedUserId: string | null = null;

  // If user applied while signed in, attach application to their user id.
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.split("Bearer ")[1];
    const { data: authData } = await supabase.auth.getUser(token);
    authedUserId = authData.user?.id ?? null;
  }

  // 3. Resolve rep if code present
  let repId: string | null = null;
  if (d.repCode) {
    const { data: rep } = await supabase
      .from("reps")
      .select("id")
      .eq("code", d.repCode.toUpperCase())
      .single();
    repId = rep?.id ?? null;
  }

  // 4. Insert application
  const extraNotes = [
    d.type === "DSO" ? `Organization: ${d.dsoName}; Associates: ${d.associateCount}` : null,
    d.additionalNotes || null,
  ].filter(Boolean).join("\n") || null;

  const { data: app, error } = await supabase
    .from("applications")
    .insert({
      user_id:            authedUserId,
      first_name:         d.firstName,
      last_name:          d.lastName,
      email:              d.email.toLowerCase(),
      phone:              d.phone ?? null,
      country:            d.country,
      state:              d.state ?? null,
      type:               d.type.toLowerCase() as "dentist" | "dso",
      experience:         d.experience,
      procedure_interest: d.procedureInterest,
      case_description:   d.caseDescription ?? null,
      destination:        d.destination ?? null,
      date_start:         d.dateStart,
      date_end:           d.dateEnd,
      funded:             d.funded === "Self-funded" ? "self_funded"
                            : d.funded === "Employer-funded" ? "employer_funded"
                            : null,
      budget:             d.budget ?? null,
      currency:           d.currency,
      additional_notes:   extraNotes,
      rep_id:             repId,
      rep_code:           d.repCode ? d.repCode.toUpperCase() : null,
      status:             "pending_review",
      terms_accepted_at:  new Date().toISOString(),
      terms_version:      DENTIST_TERMS_VERSION,
    })
    .select()
    .single();

  if (error) {
    console.error("[applications] insert error:", error);
    res.status(500).json({ error: "Failed to save application" });
    return;
  }

  // 5. Increment rep lead count (fire and forget)
  if (repId) {
    keepAlive(supabase.rpc("increment_rep_leads", { p_rep_id: repId })).catch(err => console.error("[applications] increment_rep_leads failed:", err));
  }

  // 6. Send emails (non-blocking — don't fail the request if email fails)
  const applicantEmail = templates.applicationReceived(d.firstName, d.procedureInterest);
  const adminEmail     = templates.adminNewLead({
    name:        `${d.firstName} ${d.lastName}`,
    email:       d.email,
    procedure:   d.procedureInterest,
    destination: d.destination ?? "No preference",
    experience:  d.experience,
    type:        d.type,
    funded:      d.funded ?? "Not specified",
    budget:      d.budget,
    currency:    d.currency,
    repCode:     d.repCode,
  });

  await Promise.all([
    sendEmail({ to: d.email,                           ...applicantEmail }),
    sendEmail({ to: process.env.ADMIN_EMAIL ?? "",     ...adminEmail     }),
  ]);

  // 7. Return the new application id
  res.status(201).json({ id: app.id, status: "pending_review" });
});