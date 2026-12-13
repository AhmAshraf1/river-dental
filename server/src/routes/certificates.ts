// src/routes/certificates.ts
import { Router, Request, Response } from "express";
import { supabase }                  from "../lib/supabase";
import { authenticate }              from "../middleware/auth";
import { requireRole }               from "../middleware/requireRole";
import { issueCertificate, createPendingCertificate, CERT_AUTO_GENERATE } from "../lib/issueCertificate";
import { sendEmail }                 from "../lib/email";
import { z }                         from "zod";

const router = Router();

// ─────────────────────────────────────────────
// POST /certificates  (admin only — manual trigger)
// ─────────────────────────────────────────────
router.post(
  "/",
  authenticate,
  requireRole("admin"),
  async (req: Request, res: Response) => {
    const { booking_id, case_log_id } = req.body;

    if (!booking_id || !case_log_id) {
      res.status(400).json({ error: "booking_id and case_log_id are required" });
      return;
    }

    try {
      const cert = CERT_AUTO_GENERATE()
        ? await issueCertificate(booking_id, case_log_id)
        : await createPendingCertificate(booking_id, case_log_id);
      res.status(201).json(cert);
    } catch (err: any) {
      const msg = err.message ?? "Certificate issuance failed";
      const status = msg.includes("already exists") ? 409
                   : msg.includes("not found")      ? 404
                   : 500;
      res.status(status).json({ error: msg });
    }
  }
);

// ─────────────────────────────────────────────
// GET /certificates/booking/:bookingId  (dentist or admin)
// ─────────────────────────────────────────────
router.get(
  "/booking/:bookingId",
  authenticate,
  async (req: Request, res: Response) => {
    const { bookingId } = req.params;
    const user = (req as any).user;

    // Dentist: verify they own the booking
    if (user.role === "dentist") {
      const { data: booking } = await supabase
        .from("bookings")
        .select("id")
        .eq("id", bookingId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!booking) {
        res.status(403).json({ error: "Access denied" });
        return;
      }
    }

    const { data: cert, error } = await supabase
      .from("certificates")
      .select("id, booking_id, ce_credits, issued_at, pdf_url, case_summary")
      .eq("booking_id", bookingId)
      .maybeSingle();

    if (error) { res.status(500).json({ error: error.message }); return; }
    if (!cert)  { res.status(404).json({ error: "Certificate not yet issued" }); return; }

    res.json(cert);
  }
);


// ─────────────────────────────────────────────
// GET /certificates  (admin — list, to show which are awaiting a PDF)
// ─────────────────────────────────────────────
router.get("/", authenticate, requireRole("admin"), async (_req: Request, res: Response) => {
  const { data, error } = await supabase
    .from("certificates")
    .select("id, booking_id, case_log_id, ce_credits, issued_at, pdf_url")
    .order("issued_at", { ascending: false });
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json(data ?? []);
});

// ─────────────────────────────────────────────
// POST /certificates/:id/upload-url  (admin)
// Returns a signed upload target for the private `certificates` bucket.
// Body: { size: number }  — PDF only, max 5 MB
// ─────────────────────────────────────────────
const UploadSchema = z.object({ size: z.number().int().positive().max(5 * 1024 * 1024, "PDF must be 5MB or smaller") });

router.post("/:id/upload-url", authenticate, requireRole("admin"), async (req: Request, res: Response) => {
  const parsed = UploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const { data: cert } = await supabase.from("certificates").select("id").eq("id", req.params.id).maybeSingle();
  if (!cert) { res.status(404).json({ error: "Certificate not found" }); return; }

  const path = `${cert.id}-${Date.now()}.pdf`;
  const { data, error } = await supabase.storage.from("certificates").createSignedUploadUrl(path);
  if (error || !data) { res.status(500).json({ error: "Could not prepare upload" }); return; }
  res.json({ path: data.path, token: data.token });
});

// ─────────────────────────────────────────────
// PUT /certificates/:id/pdf  (admin)
// Body: { path } — attaches the uploaded PDF and emails the dentist
// ─────────────────────────────────────────────
const AttachSchema = z.object({ path: z.string().regex(/^[0-9a-f-]{36}-\d+\.pdf$/) });

router.put("/:id/pdf", authenticate, requireRole("admin"), async (req: Request, res: Response) => {
  const parsed = AttachSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.path.startsWith(String(req.params.id))) {
    res.status(400).json({ error: "Invalid file reference" });
    return;
  }

  const { data: cert, error } = await supabase
    .from("certificates")
    .update({ pdf_url: parsed.data.path })
    .eq("id", req.params.id)
    .select("id, ce_credits, users ( first_name, last_name, email ), bookings ( program_title )")
    .single();
  if (error || !cert) { res.status(404).json({ error: "Certificate not found" }); return; }

  const user: any    = Array.isArray(cert.users) ? cert.users[0] : cert.users;
  const booking: any = Array.isArray(cert.bookings) ? cert.bookings[0] : cert.bookings;
  if (user?.email) {
    sendEmail({
      to: user.email,
      subject: "Your River Dental Certificate is Ready",
      html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
        <h2 style="color:#0A1628;">Congratulations, Dr. ${user.first_name ?? ""}!</h2>
        <p style="color:#4B5563;line-height:1.7;">Your <strong>${booking?.program_title ?? "program"}</strong> certificate (${cert.ce_credits} CE credits) is ready.</p>
        <a href="${process.env.CLIENT_URL}/dentist/report" style="display:inline-block;margin-top:24px;padding:12px 24px;background:#0C1B33;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Download Certificate →</a>
        <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Education Team</p></div>`,
    }).catch(err => console.error("[cert email error]", err));
  }
  res.json({ id: cert.id, pdf_url: parsed.data.path });
});

// ─────────────────────────────────────────────
// GET /certificates/:id/pdf-url  (dentist or admin) → { url } short-lived signed link
// (A plain <a href> cannot send the Bearer token, so the frontend fetches this.)
// ─────────────────────────────────────────────
router.get("/:id/pdf-url", authenticate, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const { data: cert } = await supabase
    .from("certificates").select("id, booking_id, pdf_url").eq("id", req.params.id).maybeSingle();
  if (!cert) { res.status(404).json({ error: "Certificate not found" }); return; }

  if (user.role === "dentist") {
    const { data: b } = await supabase.from("bookings").select("id")
      .eq("id", cert.booking_id).eq("user_id", user.id).maybeSingle();
    if (!b) { res.status(403).json({ error: "Access denied" }); return; }
  }
  if (!cert.pdf_url) { res.status(404).json({ error: "Certificate PDF is not available yet" }); return; }

  const { data: signed, error } = await supabase.storage.from("certificates").createSignedUrl(cert.pdf_url, 60);
  if (error || !signed?.signedUrl) { res.status(500).json({ error: "Could not generate download link" }); return; }
  res.json({ url: signed.signedUrl });
});

// ─────────────────────────────────────────────
// GET /certificates/:id/pdf  (dentist or admin — signed URL redirect)
// ─────────────────────────────────────────────
router.get(
  "/:id/pdf",
  authenticate,
  async (req: Request, res: Response) => {
    const { id }  = req.params;
    const user    = (req as any).user;

    const { data: cert, error } = await supabase
      .from("certificates")
      .select("id, booking_id, pdf_url")
      .eq("id", id)
      .single();

    if (error || !cert) { res.status(404).json({ error: "Certificate not found" }); return; }

    // Dentist guard — must own the booking
    if (user.role === "dentist") {
      const { data: booking } = await supabase
        .from("bookings")
        .select("id")
        .eq("id", cert.booking_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (!booking) { res.status(403).json({ error: "Access denied" }); return; }
    }

    if (!cert.pdf_url) {
      res.status(404).json({ error: "PDF not yet generated for this certificate" });
      return;
    }

    // Generate a 60-second signed URL
    const { data: signed, error: signErr } = await supabase.storage
      .from("certificates")
      .createSignedUrl(cert.pdf_url, 60);

    if (signErr || !signed?.signedUrl) {
      res.status(500).json({ error: "Could not generate download link" });
      return;
    }

    // Redirect — browser handles the download
    res.redirect(signed.signedUrl);
  }
);

export default router;