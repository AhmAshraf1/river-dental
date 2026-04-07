import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";

export const dsoConsultationsRouter = Router();
const nameRegex = /^[A-Za-z]+(?:[ '-][A-Za-z]+)*$/;
const phoneRegex = /^\+?[0-9 ()-]{8,20}$/;

const DSOConsultationSchema = z.object({
  orgName:              z.string().trim().min(1, "Organization name required"),
  contactName:          z.string().trim().min(1, "Contact name required").regex(nameRegex, "Contact name must contain letters only"),
  contactRole:          z.string().trim().min(1, "Contact role required"),
  email:                z.string().trim().email("Valid email required"),
  phone:                z.string().trim().min(1, "Phone required").regex(phoneRegex, "Valid phone required"),
  locationCount:        z.coerce.number().int().positive("Location count required"),
  associateCount:       z.string().trim().min(1, "Associate count required"),
  specialtyFocus:       z.string().trim().min(1, "Specialty focus required"),
  currentTraining:      z.string().trim().optional(),
  trainingGoal:         z.string().trim().min(10, "Training goal required"),
  timeline:             z.string().trim().min(1, "Timeline required"),
  budget:               z.string().trim().min(1, "Budget required"),
  preferredDestination: z.string().trim().min(1, "Preferred destination required"),
  additionalNotes:      z.string().trim().optional(),
});

// POST /dso-consultations
dsoConsultationsRouter.post("/", async (req, res) => {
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
      additional_notes:      d.additionalNotes ?? null,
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