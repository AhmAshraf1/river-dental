// src/routes/certificates.ts
import { Router, Request, Response } from "express";
import { supabase }                  from "../lib/supabase";
import { authenticate }              from "../middleware/auth";
import { requireRole }               from "../middleware/requireRole";
import { issueCertificate }          from "../lib/issueCertificate";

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
      const cert = await issueCertificate(booking_id, case_log_id);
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