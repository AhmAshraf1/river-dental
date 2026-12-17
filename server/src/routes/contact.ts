import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";
import { requireTurnstile } from "../lib/turnstile";
import { nameRegex, phoneRegex, LIMITS } from "../lib/validators";

export const contactRouter = Router();

const SUBJECTS = [
  "General Enquiry", "Program Information", "DSO / Group Training",
  "Partnership Opportunity", "Technical Support", "Other",
] as const;

const ContactSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(LIMITS.name * 2).regex(nameRegex, "Full name must contain letters only"),
  email:    z.string().trim().max(LIMITS.email).email("Valid email address is required"),
  phone:    z.string().trim().min(1, "Phone number is required").regex(phoneRegex, "Valid phone number is required"),
  subject:  z.enum(SUBJECTS, { error: "Please select a valid subject" }),
  message:  z.string().trim().min(10, "Message must be at least 10 characters").max(LIMITS.message),
  turnstileToken: z.string().max(2048).optional(),
});

// POST /contact
contactRouter.post("/", async (req, res) => {
  if (!(await requireTurnstile(req, res))) return;

  const parsed = ContactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  const { data: msg, error } = await supabase
    .from("contact_messages")
    .insert({
      full_name: d.fullName,
      email:     d.email.toLowerCase(),
      phone:     d.phone,
      subject:   d.subject,
      message:   d.message,
    })
    .select()
    .single();

  if (error) {
    console.error("[contact] insert error:", error);
    res.status(500).json({ error: "Failed to save contact message" });
    return;
  }

  // Notify admin
  const adminEmail = templates.contactMessageReceived(d.fullName, d.email, d.subject, d.message);
  await sendEmail({ to: process.env.ADMIN_EMAIL ?? "", ...adminEmail });

  res.status(201).json({ id: msg.id });
});
