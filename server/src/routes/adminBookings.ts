// src/routes/adminBookings.ts  — mounted at /admin/bookings (admin only)
// Booking management: edit status/payment/dates/cases, concierge checklist, materials.
import { Router } from "express";
import { randomUUID } from "crypto";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const adminBookingsRouter = Router();
adminBookingsRouter.use(authenticate as any);
adminBookingsRouter.use(requireRole("admin") as any);

const BUCKET = "materials";
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const uuid = z.string().uuid();

// GET /admin/bookings
adminBookingsRouter.get("/", async (_req, res) => {
  const { data, error } = await supabase
    .from("bookings")
    .select("id, status, payment_status, program_title, destination, dates, total_price, deposit_amount, minimum_cases, expected_cases, created_at, users ( first_name, last_name, email )")
    .order("created_at", { ascending: false });
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json(data ?? []);
});

// GET /admin/bookings/:id  (full detail + checklist + materials)
adminBookingsRouter.get("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  const { data: booking } = await supabase
    .from("bookings")
    .select("*, users ( first_name, last_name, email )")
    .eq("id", req.params.id)
    .maybeSingle();
  if (!booking) { res.status(404).json({ error: "Booking not found" }); return; }

  const [{ data: checklist }, { data: materials }] = await Promise.all([
    supabase.from("concierge_checklist").select("id, item, is_done").eq("booking_id", booking.id).order("updated_at"),
    supabase.from("materials").select("id, title, type, file_size, file_url, is_released, released_at").eq("booking_id", booking.id).order("created_at"),
  ]);
  res.json({ ...booking, checklist: checklist ?? [], materials: materials ?? [] });
});

// PUT /admin/bookings/:id
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();
const BookingUpdateSchema = z.object({
  status:         z.enum(["pending", "booked", "active", "completed", "cancelled"]).optional(),
  payment_status: z.enum(["pending", "deposit_paid", "paid_in_full", "refunded", "partial_refund"]).optional(),
  dates:          z.string().max(200).optional(),
  clinic:         z.string().max(200).nullable().optional(),
  instructor:     z.string().max(200).nullable().optional(),
  minimum_cases:  z.number().int().min(0).optional(),
  expected_cases: z.number().int().min(0).optional(),
  total_price:    z.number().min(0).nullable().optional(),
  deposit_amount: z.number().min(0).nullable().optional(),
  balance_due_date: optDate,
  accommodation:  z.string().max(500).nullable().optional(),
  check_in:       optDate,
  check_out:      optDate,
  transfer_info:  z.string().max(500).nullable().optional(),
  whatsapp_line:  z.string().max(50).nullable().optional(),
}).strict().superRefine((d, ctx) => {
  if (d.check_in && d.check_out && d.check_out < d.check_in)
    ctx.addIssue({ code: "custom", path: ["check_out"], message: "Check-out must be on or after check-in" });
  if (d.total_price != null && d.deposit_amount != null && d.deposit_amount > d.total_price)
    ctx.addIssue({ code: "custom", path: ["deposit_amount"], message: "Deposit cannot exceed total price" });
});

adminBookingsRouter.put("/:id", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  const parsed = BookingUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }
  const update: Record<string, unknown> = { ...parsed.data, updated_at: new Date().toISOString() };
  const now = new Date().toISOString();
  if (parsed.data.payment_status) {
    // Stamp paid-at times only when the payment status actually changes
    const { data: current } = await supabase.from("bookings").select("payment_status").eq("id", req.params.id).maybeSingle();
    if (current && current.payment_status !== parsed.data.payment_status) {
      if (parsed.data.payment_status === "deposit_paid") update.deposit_paid_at = now;
      if (parsed.data.payment_status === "paid_in_full") update.fully_paid_at = now;
    }
  }

  const { data, error } = await supabase.from("bookings").update(update).eq("id", req.params.id).select().maybeSingle();
  if (error) { res.status(500).json({ error: error.message }); return; }
  if (!data) { res.status(404).json({ error: "Booking not found" }); return; }
  res.json(data);
});

// ── Concierge checklist ──────────────────────
const ItemSchema = z.object({ item: z.string().trim().min(1).max(200) });

adminBookingsRouter.post("/:id/checklist", async (req, res) => {
  const parsed = ItemSchema.safeParse(req.body);
  if (!uuid.safeParse(req.params.id).success || !parsed.success) { res.status(400).json({ error: "Validation failed" }); return; }
  const { data, error } = await supabase
    .from("concierge_checklist").insert({ booking_id: req.params.id, item: parsed.data.item }).select("id, item, is_done").single();
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.status(201).json(data);
});

adminBookingsRouter.delete("/:id/checklist/:itemId", async (req, res) => {
  const { error } = await supabase
    .from("concierge_checklist").delete().eq("id", req.params.itemId).eq("booking_id", req.params.id);
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.json({ ok: true });
});

// ── Materials ────────────────────────────────
// 1) POST /:id/materials/upload-url {name,size} -> {path, token}
// 2) upload straight to Storage  3) POST /:id/materials {title,type,file_size,path}
const MatUploadSchema = z.object({
  name: z.string().min(1).max(200),
  size: z.number().int().positive().max(MAX_FILE_BYTES, "File must be 25MB or smaller"),
});

adminBookingsRouter.post("/:id/materials/upload-url", async (req, res) => {
  const parsed = MatUploadSchema.safeParse(req.body);
  if (!uuid.safeParse(req.params.id).success || !parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.success ? undefined : parsed.error.flatten().fieldErrors });
    return;
  }
  const safe = parsed.data.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const path = `${req.params.id}/${randomUUID()}-${safe}`;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) { res.status(500).json({ error: "Could not prepare upload" }); return; }
  res.json({ path: data.path, token: data.token });
});

const MatCreateSchema = z.object({
  title:     z.string().trim().min(1).max(200),
  type:      z.string().max(20).optional(),
  file_size: z.string().max(20).optional(),
  path:      z.string().min(1).max(400),
});

adminBookingsRouter.post("/:id/materials", async (req, res) => {
  const parsed = MatCreateSchema.safeParse(req.body);
  if (!uuid.safeParse(req.params.id).success || !parsed.success) { res.status(400).json({ error: "Validation failed" }); return; }
  if (!parsed.data.path.startsWith(`${req.params.id}/`) || parsed.data.path.includes("..")) {
    res.status(400).json({ error: "Invalid file reference" });
    return;
  }
  const { data, error } = await supabase.from("materials").insert({
    booking_id: req.params.id,
    title:      parsed.data.title,
    type:       parsed.data.type ?? "PDF",
    file_size:  parsed.data.file_size ?? null,
    file_url:   parsed.data.path,
    is_released: false,
  }).select().single();
  if (error) { res.status(500).json({ error: error.message }); return; }
  res.status(201).json(data);
});

// PUT /admin/bookings/materials/:materialId/release {released}
adminBookingsRouter.put("/materials/:materialId/release", async (req, res) => {
  const parsed = z.object({ released: z.boolean() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation failed" }); return; }
  const { data, error } = await supabase.from("materials")
    .update({ is_released: parsed.data.released, released_at: parsed.data.released ? new Date().toISOString() : null })
    .eq("id", req.params.materialId).select().maybeSingle();
  if (error) { res.status(500).json({ error: error.message }); return; }
  if (!data) { res.status(404).json({ error: "Material not found" }); return; }
  res.json(data);
});

adminBookingsRouter.delete("/materials/:materialId", async (req, res) => {
  const { data: m } = await supabase.from("materials").select("id, file_url").eq("id", req.params.materialId).maybeSingle();
  if (!m) { res.status(404).json({ error: "Material not found" }); return; }
  if (m.file_url && !m.file_url.startsWith("http")) await supabase.storage.from(BUCKET).remove([m.file_url]);
  await supabase.from("materials").delete().eq("id", m.id);
  res.json({ ok: true });
});
