// ─────────────────────────────────────────
// PROJECT STRUCTURE
// ─────────────────────────────────────────
//
// server/
// ├── src/
// │   ├── index.ts               ← Express app entry
// │   ├── lib/
// │   │   ├── supabase.ts        ← Supabase client
// │   │   └── email.ts           ← Resend email client
// │   ├── middleware/
// │   │   ├── auth.ts            ← JWT verify + attach user
// │   │   └── requireRole.ts     ← role guard
// │   ├── routes/
// │   │   ├── applications.ts
// │   │   ├── bookings.ts
// │   │   ├── caseLogs.ts
// │   │   ├── certificates.ts
// │   │   ├── cohorts.ts
// │   │   ├── commissions.ts
// │   │   ├── destinations.ts
// │   │   ├── dsoConsultations.ts
// │   │   ├── materials.ts
// │   │   ├── payments.ts
// │   │   ├── programs.ts
// │   │   ├── refunds.ts
// │   │   └── reps.ts
// │   └── jobs/
// │       ├── autoFlagRefunds.ts ← cron: check case minimums daily
// │       └── releasesMaterials.ts
// ├── .env
// └── package.json


// ─────────────────────────────────────────
// src/index.ts
// ─────────────────────────────────────────
import express from "express";
import cors from "cors";
import { applicationsRouter } from "./routes/applications";
import { bookingsRouter } from "./routes/bookings";
import { caseLogsRouter } from "./routes/caseLogs";
import { refundsRouter } from "./routes/refunds";
import { commissionsRouter } from "./routes/commissions";
import { repsRouter } from "./routes/reps";
import { programsRouter } from "./routes/programs";
import { destinationsRouter } from "./routes/destinations";
import { cohortsRouter } from "./routes/cohorts";
import { materialsRouter } from "./routes/materials";
import { paymentsRouter } from "./routes/payments";
import { certificatesRouter } from "./routes/certificates";
import { dsoConsultationsRouter } from "./routes/dsoConsultations";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

app.use("/applications",        applicationsRouter);
app.use("/bookings",            bookingsRouter);
app.use("/case-logs",           caseLogsRouter);
app.use("/refunds",             refundsRouter);
app.use("/commissions",         commissionsRouter);
app.use("/reps",                repsRouter);
app.use("/programs",            programsRouter);
app.use("/destinations",        destinationsRouter);
app.use("/cohorts",             cohortsRouter);
app.use("/materials",           materialsRouter);
app.use("/payments",            paymentsRouter);
app.use("/certificates",        certificatesRouter);
app.use("/dso-consultations",   dsoConsultationsRouter);

app.listen(3001, () => console.log("River Dental API running on :3001"));


// ─────────────────────────────────────────
// src/lib/supabase.ts
// ─────────────────────────────────────────
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!   // service key for server-side
);


// ─────────────────────────────────────────
// src/lib/email.ts
// ─────────────────────────────────────────
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY!);

export async function sendEmail({
  to, subject, template, data,
}: {
  to: string;
  subject: string;
  template: string;
  data: Record<string, unknown>;
}) {
  const html = renderTemplate(template, data); // simple template fn
  return resend.emails.send({
    from: "River Dental <no-reply@riverdental.com>",
    to,
    subject,
    html,
  });
}

function renderTemplate(name: string, data: Record<string, unknown>) {
  // Use react-email or just string templates
  const templates: Record<string, (d: typeof data) => string> = {
    application_received: (d) => `
      <h2>Hi ${d.firstName},</h2>
      <p>Your application for <strong>${d.procedure}</strong> has been received.</p>
      <p>Our team will review it within <strong>48 hours</strong>.</p>
      <p>– River Dental Team</p>`,
    admin_new_lead: (d) => `<pre>${JSON.stringify(d.app, null, 2)}</pre>`,
    refund_decision: (d) => `
      <h2>Refund Update</h2>
      <p>Decision: <strong>${d.decision}</strong></p>
      ${d.refundAmount ? `<p>Amount: <strong>$${d.refundAmount}</strong></p>` : ""}`,
  };
  return templates[name]?.(data) ?? "";
}


// ─────────────────────────────────────────
// src/middleware/auth.ts
// ─────────────────────────────────────────
import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";

export interface AuthRequest extends Request {
  user?: { id: string; email: string; role: string };
}

export async function authenticate(
  req: AuthRequest, res: Response, next: NextFunction
) {
  const token = req.headers.authorization?.split("Bearer ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });

  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: "Invalid token" });

  // Fetch role from users table
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  req.user = { id: user.id, email: user.email!, role: profile?.role ?? "dentist" };
  next();
}


// ─────────────────────────────────────────
// src/middleware/requireRole.ts
// ─────────────────────────────────────────
import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";

export const requireRole = (...roles: string[]) =>
  (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };

// Usage:
// router.get("/", authenticate, requireRole("admin"), handler)
// router.get("/me", authenticate, requireRole("dentist", "admin"), handler)


// ─────────────────────────────────────────
// src/jobs/autoFlagRefunds.ts
// Run daily via cron (node-cron or Supabase pg_cron)
// ─────────────────────────────────────────
import { supabase } from "../lib/supabase";

export async function autoFlagRefunds() {
  // Find confirmed case logs where actual < expected and no refund exists yet
  const { data: logs } = await supabase
    .from("case_logs")
    .select("*, bookings(total_price, user_id)")
    .eq("status", "admin_confirmed")
    .eq("refund_flag", false)
    .lt("actual_cases", supabase.raw("expected_cases")); // actual < expected

  for (const log of (logs ?? [])) {
    const today = new Date();
    const decision = new Date(today);
    decision.setDate(today.getDate() + 7);
    const payout = new Date(today);
    payout.setDate(today.getDate() + 21);

    await supabase.from("refunds").insert({
      case_log_id: log.id,
      booking_id: log.booking_id,
      user_id: log.bookings.user_id,
      paid_amount: log.bookings.total_price,
      expected_cases: log.expected_cases,
      actual_cases: log.actual_cases,
      flag_date: today.toISOString().split("T")[0],
      decision_deadline: decision.toISOString().split("T")[0],
      payout_deadline: payout.toISOString().split("T")[0],
    });

    await supabase
      .from("case_logs")
      .update({ refund_flag: true, status: "refund_flagged" })
      .eq("id", log.id);
  }
}
