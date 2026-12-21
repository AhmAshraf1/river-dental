import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";
import { requireTurnstile } from "../lib/turnstile";
import { DENTIST_TERMS_VERSION } from "../lib/terms";
import { nameRegex, phoneRegex, LIMITS } from "../lib/validators";

export const dsoConsultationsRouter = Router();

const DSOConsultationSchema = z.object({
  orgName:              z.string().trim().min(1, "Organization name required").max(LIMITS.org),
  contactName:          z.string().trim().min(1, "Contact name required").max(LIMITS.name * 2).regex(nameRegex, "Contact name must contain letters only"),
  contactRole:          z.string().trim().min(1, "Contact role required").max(LIMITS.short),
  email:                z.string().trim().max(LIMITS.email).email("Valid email required"),
  phone:                z.string().trim().min(1, "Phone required").regex(phoneRegex, "Valid phone required"),
  locationCount:        z.coerce.number().int().positive("Location count required").max(10000),
  country:              z.string().trim().max(LIMITS.short).optional(),
  state:                z.string().trim().max(LIMITS.short).optional(),
  associateCount:       z.string().trim().min(1, "Associate count required").max(LIMITS.short),
  specialtyFocus:       z.string().trim().min(1, "Specialty focus required").max(LIMITS.short),
  currentTraining:      z.string().trim().max(LIMITS.short).optional(),
  trainingGoal:         z.string().trim().min(10, "Training goal required").max(LIMITS.long),
  timeline:             z.string().trim().min(1, "Timeline required").max(LIMITS.short),
  budget:               z.string().trim().min(1, "Budget required").max(LIMITS.short),
  preferredDestination: z.string().trim().min(1, "Preferred destination required").max(LIMITS.short),
  additionalNotes:      z.string().trim().max(LIMITS.long).optional(),
  agreeTerms:           z.literal(true, { error: "You must accept the Terms and Conditions" }),
  turnstileToken:       z.string().max(2048).nullish(),
});

// POST /dso-consultations
dsoConsultationsRouter.post("/", async (req, res) => {
  if (!(await requireTurnstile(req, res))) return;

  const parsed = DSOConsultationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  const { data: consult, error } = await supabase
    .from("dso_consultations")
    .insert({
      org_name:              d.orgName,
      contact_name:          d.contactName,
      contact_role:          d.contactRole ?? null,
      email:                 d.email.toLowerCase(),
      phone:                 d.phone ?? null,
      location_count:        d.locationCount ?? null,
      associate_count:       d.associateCount ?? null,
      specialty_focus:       d.specialtyFocus ?? null,
      current_training:      d.currentTraining ?? null,
      training_goal:         d.trainingGoal ?? null,
      timeline:              d.timeline ?? null,
      budget:                d.budget ?? null,
      preferred_destination: d.preferredDestination ?? null,
      additional_notes:      [d.country ? `Location: ${[d.state, d.country].filter(Boolean).join(", ")}` : null, d.additionalNotes || null].filter(Boolean).join("\n") || null,
      terms_accepted_at:     new Date().toISOString(),
      terms_version:         DENTIST_TERMS_VERSION,
    })
    .select()
    .single();

  if (error) {
    console.error("[dso-consultations] insert error:", error);
    res.status(500).json({ error: "Failed to save consultation request" });
    return;
  }

  // Notify admin
  const adminEmail = templates.dsoConsultationReceived(d.orgName, d.contactName);
  await sendEmail({ to: process.env.ADMIN_EMAIL ?? "", ...adminEmail });

  res.status(201).json({ id: consult.id });
});