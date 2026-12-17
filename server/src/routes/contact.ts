import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { sendEmail, templates } from "../lib/email";
import { requireTurnstile } from "../lib/turnstile";
import { nameRegex, phoneRegex, LIMITS } from "../lib/validators";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { isMissingSchema } from "../lib/migration";
import { keepAlive } from "../lib/keepAlive";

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

// ── Signed-in dentist support request ────────────────────────────────────────
const SUPPORT_SUBJECTS = ["booking", "payment", "travel", "certificate", "other"] as const;

const SupportSchema = z.object({
  subject:   z.enum(SUPPORT_SUBJECTS, { error: "Please select a valid subject" }),
  message:   z.string().trim().min(10, "Message must be at least 10 characters").max(2000, "Message must be at most 2000 characters"),
  bookingId: z.string().uuid("Invalid booking").optional(),
});

// POST /contact/support  (no Turnstile: caller is authenticated)
contactRouter.post("/support", authenticate as any, requireRole("dentist") as any, async (req: AuthRequest, res) => {
  const parsed = SupportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const d = parsed.data;
  const userId = req.user!.id;

  if (d.bookingId) {
    const { data: booking, error: bErr } = await supabase
      .from("bookings").select("id").eq("id", d.bookingId).eq("user_id", userId).maybeSingle();
    if (bErr) {
      console.error("[contact/support] booking lookup error:", bErr);
      res.status(500).json({ error: "Failed to send your request" });
      return;
    }
    if (!booking) {
      res.status(403).json({ error: "That booking does not belong to your account" });
      return;
    }
  }

  const { data: user } = await supabase
    .from("users").select("first_name, last_name, email, phone").eq("id", userId).single();

  const fullName = `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim() || "Dentist";
  const email = (user?.email ?? req.user!.email ?? "").toLowerCase();
  const subject = `Support: ${d.subject}`;
  const base = { full_name: fullName, email, phone: user?.phone ?? "", subject };

  let { data: msg, error } = await supabase
    .from("contact_messages")
    .insert({ ...base, message: d.message, user_id: userId, booking_id: d.bookingId ?? null, status: "new" })
    .select()
    .single();

  let storedMessage = d.message;
  if (error && isMissingSchema(error)) {
    // Migration 0006 not run: keep the booking reference in the text so admins still see it.
    storedMessage = d.bookingId ? `Booking: ${d.bookingId}\n\n${d.message}` : d.message;
    ({ data: msg, error } = await supabase
      .from("contact_messages").insert({ ...base, message: storedMessage }).select().single());
  }

  if (error || !msg) {
    console.error("[contact/support] insert error:", error);
    res.status(500).json({ error: "Failed to send your request" });
    return;
  }

  const mail = templates.contactMessageReceived(fullName, email, subject, storedMessage);
  keepAlive(sendEmail({ to: process.env.ADMIN_EMAIL ?? "", ...mail }))
    .catch(err => console.error("[contact/support] admin email failed:", err));

  res.status(201).json({ id: msg.id });
});
