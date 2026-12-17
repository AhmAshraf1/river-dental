import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { bookingStartDate, daysUntil, todayISO } from "../lib/bookingDates";
import { isMissingSchema } from "../lib/migration";

export const bookingsRouter = Router();

// Materials live in the private `materials` bucket (file_url = storage path).
// Released files are returned as 1-hour signed URLs; legacy http(s) URLs pass through.
async function signedMaterialUrl(fileUrl: string | null, released: boolean): Promise<string | null> {
  if (!fileUrl || !released) return null;
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const { data } = await supabase.storage.from("materials").createSignedUrl(fileUrl, 3600);
  return data?.signedUrl ?? null;
}


// All booking routes require authentication
bookingsRouter.use(authenticate as any);

const LIVE_STATUSES = ["active", "booked", "pending"];

/**
 * Current/next booking: nearest upcoming (start today or later) among
 * active/booked/pending; else the most recent active/booked; else the most
 * recently created of any status. `rows` may be in any order.
 */
function pickCurrentBooking(rows: any[]): any | null {
  if (rows.length === 0) return null;
  const byCreatedDesc = [...rows].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
  const today = todayISO();

  const upcoming = byCreatedDesc
    .filter(b => LIVE_STATUSES.includes(b.status))
    .map(b => ({ b, start: bookingStartDate(b) }))
    .filter((x): x is { b: any; start: string } => !!x.start && x.start >= today)
    .sort((x, y) => x.start.localeCompare(y.start));
  if (upcoming.length) return upcoming[0].b;

  return byCreatedDesc.find(b => b.status === "active" || b.status === "booked")
    ?? byCreatedDesc.find(b => b.status !== "cancelled")   // e.g. a completed program before a cancelled one
    ?? byCreatedDesc[0];
}

// ─────────────────────────────────────────────
// GET /bookings/me/all
// Every booking for this dentist, newest first
// ─────────────────────────────────────────────
bookingsRouter.get("/me/all", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, program_title, destination, dates, status, payment_status, created_at, applications ( date_start )")
    .eq("user_id", req.user!.id)
    .order("created_at", { ascending: false });

  if (error) { res.status(500).json({ error: error.message }); return; }

  const rows = data ?? [];
  const ids = rows.map((b: any) => b.id);
  let withCert = new Set<string>();
  if (ids.length) {
    const { data: certs, error: certError } = await supabase
      .from("certificates")
      .select("booking_id")
      .in("booking_id", ids);
    if (certError) { res.status(500).json({ error: certError.message }); return; }
    withCert = new Set((certs ?? []).map((c: any) => c.booking_id));
  }

  res.json(rows.map((b: any) => {
    const startDate = bookingStartDate(b);
    return {
      bookingId:     b.id,
      programTitle:  b.program_title,
      destination:   b.destination,
      dates:         b.dates,
      status:        b.status,
      paymentStatus: b.payment_status,
      startDate,
      daysUntil:     daysUntil(startDate),
      hasCertificate: withCert.has(b.id),
    };
  }));
});

// ─────────────────────────────────────────────
// GET /bookings/me
// Returns the dentist's active booking with all
// sub-data shaped to match DentistDashboard.tsx
// ─────────────────────────────────────────────
bookingsRouter.get("/me", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  // 1. Fetch all of this dentist's bookings and pick the current/next one
  const { data: all, error: bookingError } = await supabase
    .from("bookings")
    .select(`*, programs ( subtitle ), applications ( date_start )`)
    .eq("user_id", req.user!.id)
    .order("created_at", { ascending: false });

  const booking = bookingError ? null : pickCurrentBooking(all ?? []);

  if (!booking) {
    res.status(404).json({ error: "No active booking found" });
    return;
  }

  // 2. Fetch user profile for name/email
  const { data: user } = await supabase
    .from("users")
    .select("first_name, last_name, email")
    .eq("id", req.user!.id)
    .single();

  // 3. Fetch concierge checklist
  // updated_at / released_at feed the dentist notification times. If a deployment lacks
  // them, retry with the original columns so the dashboard still loads (times then fall back client-side).
  let { data: checklist, error: checklistError } = await supabase
    .from("concierge_checklist")
    .select("id, item, is_done, updated_at")
    .eq("booking_id", booking.id)
    .order("id");
  if (checklistError && isMissingSchema(checklistError)) {
    ({ data: checklist, error: checklistError } = await supabase
      .from("concierge_checklist").select("id, item, is_done").eq("booking_id", booking.id).order("id") as any);
  }

  if (checklistError) {
    console.error("[bookings/me] checklist error:", checklistError.message);
  }

  // 4. Fetch materials
  let { data: materials, error: materialsError } = await supabase
    .from("materials")
    .select("id, title, type, file_size, file_url, is_released, released_at")
    .eq("booking_id", booking.id)
    .order("created_at");
  if (materialsError && isMissingSchema(materialsError)) {
    ({ data: materials, error: materialsError } = await supabase
      .from("materials").select("id, title, type, file_size, file_url, is_released")
      .eq("booking_id", booking.id).order("created_at") as any);
  }

  if (materialsError) {
    console.error("[bookings/me] materials error:", materialsError.message);
  }

  const signedUrls = await Promise.all(
    (materials ?? []).map(m => signedMaterialUrl(m.file_url, !!m.is_released))
  );

  // 5. Shape response to match DentistDashboard.tsx exactly
  const remaining = (booking.total_price ?? 0) - (booking.deposit_amount ?? 0);

  res.json({
    bookingId: booking.id,
    bookingCreatedAt: booking.created_at ?? null,
    name:  `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim(),
    email: user?.email ?? "",
    program: {
      title:      booking.program_title,
      subtitle:   booking.programs?.subtitle ?? null,
      destination: booking.destination,
      clinic:     booking.clinic,
      instructor: booking.instructor,
      dates:      booking.dates,
      status:     booking.status,
      daysUntil:  daysUntil(bookingStartDate(booking)),
    },
    clinicalCommitment: {
      caseTypes:    booking.case_types ?? [],
      minimumCases: booking.minimum_cases,
      expectedCases: booking.expected_cases,
      disclaimer:   booking.variability_disclaimer,
    },
    payment: {
      total:       booking.total_price,
      deposit:     booking.deposit_amount,
      depositDate: booking.deposit_paid_at,
      remaining,
      dueDate:     booking.balance_due_date,
      status:      booking.payment_status,
    },
    concierge: {
      visa:          (checklist ?? []).map((c: any) => ({ id: c.id, item: c.item, done: c.is_done, updatedAt: c.updated_at ?? null })),
      accommodation: booking.accommodation,
      checkIn:       booking.check_in,
      checkOut:      booking.check_out,
      transfer:      booking.transfer_info,
      whatsapp:      booking.whatsapp_line,
    },
    materials: (materials ?? []).map((m: any, i) => ({
      id:       m.id,
      title:    m.title,
      type:     m.type,
      size:     m.file_size,
      fileUrl:  signedUrls[i],
      released: m.is_released,
      // Set by the admin release toggle; null for unreleased (or legacy rows released before it existed).
      releasedAt: m.is_released ? (m.released_at ?? null) : null,
    })),
  });
});

// ─────────────────────────────────────────────
// GET /bookings/me/materials
// Returns only released materials for this dentist
// ─────────────────────────────────────────────
bookingsRouter.get("/me/materials", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  // Same booking /bookings/me shows, so the two never disagree
  const { data: all, error: bookingError } = await supabase
    .from("bookings")
    .select("id, status, dates, created_at, applications ( date_start )")
    .eq("user_id", req.user!.id)
    .order("created_at", { ascending: false });

  const booking = bookingError ? null : pickCurrentBooking(all ?? []);

  if (!booking) {
    res.status(404).json({ error: "No active booking found" });
    return;
  }

  const { data, error } = await supabase
    .from("materials")
    .select("id, title, type, file_size, file_url, is_released, released_at")
    .eq("booking_id", booking.id)
    .order("created_at");

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  const urls = await Promise.all((data ?? []).map(m => signedMaterialUrl(m.file_url, !!m.is_released)));
  res.json((data ?? []).map((m, i) => ({ ...m, file_url: urls[i] })));
});

// ─────────────────────────────────────────────
// PUT /bookings/:id/checklist/:itemId
// Dentist ticks a checklist item as done
// ─────────────────────────────────────────────
bookingsRouter.put("/:id/checklist/:itemId", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  const ChecklistSchema = z.object({ is_done: z.boolean() });

  const parsed = ChecklistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  // Verify the booking belongs to this dentist
  const { data: booking } = await supabase
    .from("bookings")
    .select("id")
    .eq("id", req.params.id)
    .eq("user_id", req.user!.id)
    .single();

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  const { data, error } = await supabase
    .from("concierge_checklist")
    .update({ is_done: parsed.data.is_done, updated_at: new Date().toISOString() })
    .eq("id", req.params.itemId)
    .eq("booking_id", req.params.id)
    .select()
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Checklist item not found" });
    return;
  }

  res.json(data);
});

// ─────────────────────────────────────────────
// GET /bookings/:id/certificate
// Dentist gets their certificate for a booking
// ─────────────────────────────────────────────
bookingsRouter.get("/:id/certificate", requireRole("dentist") as any, async (req: AuthRequest, res) => {
  // Verify ownership
  const { data: booking } = await supabase
    .from("bookings")
    .select("id")
    .eq("id", req.params.id)
    .eq("user_id", req.user!.id)
    .single();

  if (!booking) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }

  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .eq("booking_id", req.params.id)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Certificate not yet issued" });
    return;
  }

  res.json(data);
});