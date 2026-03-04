import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";

export const refundsRouter = Router();

refundsRouter.use(authenticate as any);
refundsRouter.use(requireRole("admin") as any);

// ─────────────────────────────────────────────
// GET /refunds
// Returns all refund flags, optionally filtered by status
// ─────────────────────────────────────────────
refundsRouter.get("/", async (req, res) => {
  const { status } = req.query;

  let query = supabase
    .from("refunds")
    .select("*")
    .order("created_at", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // Shape to match AdminRefunds.tsx / REFUND_FLAGS mockData
  const shaped = (data ?? []).map(r => ({
    id:               r.id,
    dentist:          r.dentist_name,
    program:          r.program,
    paidAmount:       r.paid_amount,
    expectedCases:    r.expected_cases,
    actualCases:      r.actual_cases,
    flagDate:         r.flag_date,
    decisionDeadline: r.decision_deadline,
    payoutDeadline:   r.payout_deadline,
    status:           r.status,
    decision:         r.decision,
    resolution:       r.resolution_note,
    refundAmount:     r.refund_amount,
    notes:            r.notes,
    resolvedAt:       r.resolved_at,
  }));

  res.json(shaped);
});

// ─────────────────────────────────────────────
// PUT /refunds/:id/decide
// Admin makes a refund decision
// refund_status enum: decision_pending | resolved_full |
//                     resolved_partial | resolved_no_refund
// ─────────────────────────────────────────────
const RefundDecisionSchema = z.object({
  decision:        z.enum(["full", "partial", "none"]),
  refund_amount:   z.number().min(0).optional(),
  resolution_note: z.string().optional(),
});

refundsRouter.put("/:id/decide", async (req, res) => {
  const parsed = RefundDecisionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { data: existing } = await supabase
    .from("refunds")
    .select("id, status, booking_id")
    .eq("id", req.params.id)
    .single();

  if (!existing) {
    res.status(404).json({ error: "Refund not found" });
    return;
  }

  if (existing.status !== "decision_pending") {
    res.status(409).json({ error: "Refund has already been resolved" });
    return;
  }

  // Map decision string to refund_status enum value
  const statusMap: Record<string, string> = {
    full:    "resolved_full",
    partial: "resolved_partial",
    none:    "resolved_no_refund",
  };

  const { data, error } = await supabase
    .from("refunds")
    .update({
      decision:        parsed.data.decision,
      refund_amount:   parsed.data.refund_amount ?? null,
      resolution_note: parsed.data.resolution_note ?? null,
      status:          statusMap[parsed.data.decision],
      resolved_at:     new Date().toISOString(),
    })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  // If no refund — release held commission back to approved
  if (parsed.data.decision === "none" && existing.booking_id) {
    await supabase
      .from("commissions")
      .update({ status: "approved" })
      .eq("booking_id", existing.booking_id)
      .eq("status", "held_refund_review");
  }

  res.json(data);
});