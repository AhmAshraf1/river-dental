# Phase 7 — Certificates + PDF (Day 14)

**Goal:** Certificates auto-issued when admin confirms a case log. PDF generated from real booking data, stored in Supabase Storage bucket `certificates`, and downloadable by the dentist and DSO dashboards.

---

## What This Phase Touches

| File | Change |
|---|---|
| `server/src/lib/pdf.ts` | New — PDF generator using `pdf-lib` |
| `server/src/lib/issueCertificate.ts` | New — shared cert creation logic |
| `server/src/routes/certificates.ts` | New — 3 endpoints |
| `server/src/routes/caseLogs.ts` | Modified — auto-trigger cert on confirm |
| `server/src/lib/email.ts` | Modified — add `certificateIssued` template |
| `server/src/app.ts` | Modified — register `/certificates` route |
| `frontend/src/pages/DentistDashboard.tsx` | Modified — real cert fetch + download |
| `frontend/src/pages/DSODashboard.tsx` | Modified — per-associate PDF link |

---

## Real Schema Reference (from `Database Schema for Project.sql`)

```sql
CREATE TABLE certificates (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   UUID REFERENCES bookings(id),
  user_id      UUID REFERENCES users(id),
  case_log_id  UUID REFERENCES case_logs(id),
  ce_credits   INT,
  issued_at    TIMESTAMPTZ DEFAULT NOW(),
  pdf_url      TEXT,          -- Supabase Storage path (not public URL)
  case_summary TEXT
);
```

> **Note:** The schema uses `pdf_url` (not `storage_path`) and `user_id` as a direct column. No `cert_number` or `cases_count` column exists in the schema — those values will be stored in `case_summary` (JSON string) and derived at read time.

Key related columns from **`bookings`** (all available as snapshots at booking time):
- `program_title TEXT` — snapshot of program name
- `destination TEXT` — snapshot of destination
- `instructor TEXT` — snapshot of instructor name
- `dates TEXT` — human-readable program dates (e.g. "April 7–10, 2026")
- `minimum_cases INT`

Key related columns from **`case_logs`**:
- `actual_cases INT`
- `case_types TEXT[]`
- `status case_status` — must be `'admin_confirmed'` before cert is issued

Key related columns from **`users`**:
- `first_name TEXT`
- `last_name TEXT`
- `email TEXT`

---

## Step 1 — Install PDF Dependencies

```bash
cd server
npm install pdf-lib @pdf-lib/fontkit
```

> We use `pdf-lib` (pure JS, no headless browser). Runs cleanly on Railway. `@pdf-lib/fontkit` is required to embed custom fonts. Without it, only the 14 standard PDF fonts are available.

---

## Step 2 — Create Supabase Storage Bucket

In **Supabase Dashboard → Storage → New bucket**:

| Setting | Value |
|---|---|
| Name | `certificates` |
| Public | ❌ No (private — signed URLs only) |

Confirm the `materials` bucket also exists (created in Phase 5). Both must be private.

---

## Step 3 — Create `src/lib/pdf.ts`

Builds an A4 landscape PDF using real booking snapshot data. All fields come directly from the `bookings` and `case_logs` tables — no joins to `programs` needed since booking stores snapshots.

```typescript
// src/lib/pdf.ts
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface CertificateData {
  certId:        string;   // certificate UUID — used as unique identifier on PDF
  dentistName:   string;   // users.first_name + last_name
  programTitle:  string;   // bookings.program_title
  destination:   string;   // bookings.destination
  dates:         string;   // bookings.dates  e.g. "April 7–10, 2026"
  instructorName:string;   // bookings.instructor
  casesCompleted:number;   // case_logs.actual_cases
  caseTypes:     string[]; // case_logs.case_types
  ceCredits:     number;   // passed in from CE credit lookup or default
  issuedDate:    string;   // formatted today's date
}

export async function generateCertificatePDF(data: CertificateData): Promise<Uint8Array> {
  const doc  = await PDFDocument.create();
  // @pdf-lib/fontkit must be registered before embedding non-standard fonts
  // Using StandardFonts here to avoid the fontkit import complexity at first pass
  const page = doc.addPage([841.89, 595.28]); // A4 landscape
  const { width, height } = page.getSize();

  const bold    = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const navy  = rgb(0.047, 0.106, 0.2);   // #0C1B33
  const gold  = rgb(0.788, 0.659, 0.298); // #C9A84C
  const gray  = rgb(0.42,  0.443, 0.49);
  const white = rgb(1, 1, 1);

  // ── Background ──
  page.drawRectangle({ x: 0, y: 0, width, height, color: white });

  // Navy left sidebar
  page.drawRectangle({ x: 0, y: 0, width: 220, height, color: navy });

  // Gold accent lines top + bottom (right panel)
  page.drawRectangle({ x: 220, y: height - 6, width: width - 220, height: 6, color: gold });
  page.drawRectangle({ x: 220, y: 0,          width: width - 220, height: 6, color: gold });

  // ── Left panel — branding ──
  page.drawText("RIVER",   { x: 30, y: height - 80,  size: 28, font: bold,    color: gold  });
  page.drawText("DENTAL",  { x: 30, y: height - 108, size: 28, font: bold,    color: white });
  page.drawText("INSTITUTE",{ x: 30, y: height - 132, size: 11, font: regular, color: gold, characterSpacing: 3 });

  // Divider
  page.drawLine({
    start: { x: 30, y: height - 148 }, end: { x: 190, y: height - 148 },
    thickness: 1, color: gold, opacity: 0.4,
  });

  // Certificate ID (bottom of left panel)
  page.drawText("Certificate ID", { x: 30, y: 100, size: 9,  font: regular, color: gold,  opacity: 0.7 });
  page.drawText(data.certId.slice(0, 8).toUpperCase(), {
    x: 30, y: 82, size: 10, font: bold, color: white,
  });

  // Issued date
  page.drawText("Issued",         { x: 30, y: 60, size: 9,  font: regular, color: gold,  opacity: 0.7 });
  page.drawText(data.issuedDate,  { x: 30, y: 42, size: 10, font: bold,    color: white });

  // ── Right panel ──
  const rx = 250;

  page.drawText("CERTIFICATE OF COMPLETION", {
    x: rx, y: height - 70, size: 11, font: bold, color: gold, characterSpacing: 2,
  });

  page.drawText("This certifies that", {
    x: rx, y: height - 115, size: 13, font: regular, color: gray,
  });

  // Dentist name — large
  page.drawText(data.dentistName, {
    x: rx, y: height - 160, size: 34, font: bold, color: navy,
  });

  // Gold underline under name
  const nameW = bold.widthOfTextAtSize(data.dentistName, 34);
  page.drawLine({
    start: { x: rx, y: height - 168 }, end: { x: rx + nameW, y: height - 168 },
    thickness: 2, color: gold,
  });

  page.drawText("has successfully completed the", {
    x: rx, y: height - 200, size: 13, font: regular, color: gray,
  });

  // Program title
  page.drawText(data.programTitle, {
    x: rx, y: height - 232, size: 22, font: bold, color: navy,
  });

  // Details row — all from booking snapshots
  const detailY = height - 278;
  const details = [
    { label: "Destination",  value: data.destination   },
    { label: "Dates",        value: data.dates          },
    { label: "Instructor",   value: data.instructorName },
    { label: "Cases",        value: String(data.casesCompleted) },
    { label: "CE Credits",   value: String(data.ceCredits)      },
  ];

  let detailX = rx;
  for (const d of details) {
    page.drawText(d.label.toUpperCase(), {
      x: detailX, y: detailY, size: 7.5, font: bold, color: gold, characterSpacing: 1,
    });
    page.drawText(d.value, {
      x: detailX, y: detailY - 16, size: 11, font: bold, color: navy,
    });
    detailX += 118;
  }

  // Case types (small tag row)
  if (data.caseTypes.length > 0) {
    const tagsY = height - 330;
    page.drawText("Procedures: " + data.caseTypes.join(" · "), {
      x: rx, y: tagsY, size: 9, font: regular, color: gray,
    });
  }

  // Signature line
  page.drawLine({
    start: { x: rx, y: 90 }, end: { x: rx + 160, y: 90 },
    thickness: 1, color: navy, opacity: 0.3,
  });
  page.drawText("Clinical Director",      { x: rx, y: 74, size: 9, font: regular, color: gray });
  page.drawText("River Dental Institute", { x: rx, y: 60, size: 9, font: regular, color: gray });

  return doc.save();
}
```

---

## Step 4 — Create `src/lib/issueCertificate.ts`

Centralised function used by both the manual admin endpoint and the auto-trigger. Reads from the **booking snapshot fields** directly — no join to `programs` required.

```typescript
// src/lib/issueCertificate.ts
import { supabase }               from "./supabase";
import { generateCertificatePDF } from "./pdf";
import { sendEmail }              from "./email";

// CE credits by program title (since programs table has no ce_credits column yet)
// This map is the source of truth until a ce_credits column is added to programs
const CE_CREDITS_MAP: Record<string, number> = {
  "Full Arch Rehabilitation":            20,
  "Implant Placement Intensive":         16,
  "Periodontal Surgery Certification":   12,
  "Oral Surgery Advanced":               16,
  "Aesthetic & Restorative Certification": 12,
};
const DEFAULT_CE_CREDITS = 16;

export async function issueCertificate(bookingId: string, caseLogId: string) {
  // 1. Fetch booking — all fields are snapshots, no join needed
  const { data: booking, error: bErr } = await supabase
    .from("bookings")
    .select(`
      id,
      user_id,
      program_title,
      destination,
      instructor,
      dates,
      users ( first_name, last_name, email )
    `)
    .eq("id", bookingId)
    .single();

  if (bErr || !booking) throw new Error("Booking not found: " + bookingId);

  // 2. Fetch case log for actual_cases and case_types
  const { data: caseLog, error: clErr } = await supabase
    .from("case_logs")
    .select("actual_cases, case_types")
    .eq("id", caseLogId)
    .single();

  if (clErr || !caseLog) throw new Error("Case log not found: " + caseLogId);

  // 3. Check for existing cert — prevent duplicates
  const { data: existing } = await supabase
    .from("certificates")
    .select("id")
    .eq("booking_id", bookingId)
    .maybeSingle();

  if (existing) throw new Error("Certificate already exists for booking: " + bookingId);

  // 4. Build cert data
  const user        = booking.users as any;
  const dentistName = `Dr. ${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim();
  const ceCredits   = CE_CREDITS_MAP[booking.program_title ?? ""] ?? DEFAULT_CE_CREDITS;
  const issuedDate  = new Date().toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });
  const caseSummary = JSON.stringify({
    actual_cases: caseLog.actual_cases,
    case_types:   caseLog.case_types,
    ce_credits:   ceCredits,
  });

  // 5. Generate PDF bytes
  const pdfBytes = await generateCertificatePDF({
    certId:         "",                          // placeholder — filled after insert
    dentistName,
    programTitle:   booking.program_title   ?? "",
    destination:    booking.destination     ?? "",
    dates:          booking.dates           ?? "",
    instructorName: booking.instructor      ?? "",
    casesCompleted: caseLog.actual_cases    ?? 0,
    caseTypes:      caseLog.case_types      ?? [],
    ceCredits,
    issuedDate,
  });

  // 6. Insert certificate row first to get the UUID
  const { data: cert, error: insertErr } = await supabase
    .from("certificates")
    .insert({
      booking_id:   bookingId,
      user_id:      booking.user_id,
      case_log_id:  caseLogId,
      ce_credits:   ceCredits,
      issued_at:    new Date().toISOString(),
      case_summary: caseSummary,
      // pdf_url filled after upload below
    })
    .select()
    .single();

  if (insertErr || !cert) throw new Error("Failed to insert certificate: " + insertErr?.message);

  // 7. Regenerate PDF with real cert UUID
  const pdfBytesWithId = await generateCertificatePDF({
    certId:         cert.id,
    dentistName,
    programTitle:   booking.program_title   ?? "",
    destination:    booking.destination     ?? "",
    dates:          booking.dates           ?? "",
    instructorName: booking.instructor      ?? "",
    casesCompleted: caseLog.actual_cases    ?? 0,
    caseTypes:      caseLog.case_types      ?? [],
    ceCredits,
    issuedDate,
  });

  // 8. Upload to Supabase Storage bucket `certificates`
  const storagePath = `${cert.id}.pdf`;
  const { error: uploadErr } = await supabase.storage
    .from("certificates")
    .upload(storagePath, pdfBytesWithId, {
      contentType: "application/pdf",
      upsert:      false,
    });

  if (uploadErr) {
    // Clean up the orphaned cert row
    await supabase.from("certificates").delete().eq("id", cert.id);
    throw new Error("Storage upload failed: " + uploadErr.message);
  }

  // 9. Update cert row with pdf_url (the storage path)
  await supabase
    .from("certificates")
    .update({ pdf_url: storagePath })
    .eq("id", cert.id);

  // 10. Send certificate-issued email (non-blocking)
  if (user?.email) {
    sendEmail({
      to:      user.email,
      subject: "Your River Dental Certificate is Ready",
      html: `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;">
          <h2 style="color:#0A1628;">Congratulations, ${dentistName}!</h2>
          <p style="color:#4B5563;line-height:1.7;">
            Your <strong>${booking.program_title}</strong> certificate has been issued.
            ${ceCredits} CE credits · ${caseLog.actual_cases} cases completed.
          </p>
          <p style="color:#4B5563;line-height:1.7;">
            Log in to your dentist portal to download your PDF certificate.
          </p>
          <a href="${process.env.CLIENT_URL}/dentist/report"
             style="display:inline-block;margin-top:24px;padding:12px 24px;background:#0C1B33;color:white;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">
            Download Certificate →
          </a>
          <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Education Team</p>
        </div>
      `,
    }).catch(err => console.error("[cert email error]", err));
  }

  return { ...cert, pdf_url: storagePath };
}
```

---

## Step 5 — Create `src/routes/certificates.ts`

```typescript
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
```

---

## Step 6 — Auto-Trigger on Case Confirm (`src/routes/caseLogs.ts`)

In the existing `PUT /case-logs/:id/confirm` handler, add the auto-issue call **after** the status update succeeds. Import `issueCertificate` at the top of the file.

```typescript
// Add at top of caseLogs.ts
import { issueCertificate } from "../lib/issueCertificate";
```

Find the confirm handler and add after the successful status update:

```typescript
// After: supabase.from("case_logs").update({ status: "admin_confirmed", confirmed_at: ... })

// Auto-issue certificate (non-blocking — confirm still succeeds even if cert fails)
const { data: log } = await supabase
  .from("case_logs")
  .select("id, booking_id, actual_cases")
  .eq("id", req.params.id)
  .single();

if (log?.booking_id) {
  issueCertificate(log.booking_id, log.id)
    .then(() => console.log(`[cert] Auto-issued for booking ${log.booking_id}`))
    .catch(err => console.error("[cert] Auto-issue failed (non-blocking):", err.message));
}
```

> The `.catch()` ensures a cert failure never breaks the confirm response. Admin can always retry via `POST /certificates` manually.

---

## Step 7 — Register Route in `app.ts`

```typescript
import certificateRoutes from "./routes/certificates";

app.use("/certificates", certificateRoutes);
```

---

## Step 8 — Wire `DentistDashboard.tsx` Report Tab

The current `report` tab in `DentistDashboard.tsx` shows a static placeholder. Replace it with a real API call.

**Add state and fetch near the top of the component** (after existing `useState` declarations):

```typescript
const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

const [cert, setCert]           = useState<any>(null);
const [certLoading, setCertLoading] = useState(false);

// bookingId comes from d.id once DENTIST_PROFILE is replaced with API data in Phase 3/4
// For now, use the mock booking id pattern
const bookingId = d.id ?? null;

useEffect(() => {
  if (!bookingId) return;
  const token = localStorage.getItem("river_token");
  setCertLoading(true);
  fetch(`${API}/certificates/booking/${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
    .then(r => r.ok ? r.json() : null)
    .then(data => setCert(data))
    .catch(() => {})
    .finally(() => setCertLoading(false));
}, [bookingId]);
```

**Replace the existing `{tab === "report" && (` block:**

```tsx
{tab === "report" && (
  <div>
    {certLoading ? (
      <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading...</div>
    ) : cert ? (
      <>
        {/* Certificate issued */}
        <div
          className="p-8 rounded-xl text-center mb-5"
          style={{ background: "#F0FDF4", border: "2px solid #BBF7D0" }}
        >
          <Award size={40} className="mx-auto mb-3" style={{ color: "#C9A84C" }} />
          <h3 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700 }}>
            Certificate of Completion
          </h3>
          {(() => {
            const summary = cert.case_summary ? JSON.parse(cert.case_summary) : {};
            return (
              <>
                <p className="text-xs mb-1" style={{ color: "#9CA3AF" }}>
                  Cert ID: {cert.id?.slice(0, 8).toUpperCase()} · {cert.ce_credits} CE Credits · {summary.actual_cases ?? "—"} Cases
                </p>
                <p className="text-xs mb-5" style={{ color: "#9CA3AF" }}>
                  Issued {new Date(cert.issued_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                </p>
              </>
            );
          })()}
          <a
            href={`${API}/certificates/${cert.id}/pdf`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#0C1B33", color: "white" }}
          >
            <Download size={14} /> Download Certificate PDF
          </a>
        </div>

        {/* What you received */}
        <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>What You Received</p>
          {[
            "Case log summary with procedure codes",
            `CE certificate (${cert.ce_credits} credits — ADA recognized)`,
            "Instructor evaluation & feedback",
            "Program completion letter (for credentialing)",
            "Digital badge for LinkedIn / website",
          ].map(item => (
            <div key={item} className="flex items-start gap-2 py-2 text-sm" style={{ color: "#374151" }}>
              <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#C9A84C" }} />
              {item}
            </div>
          ))}
        </div>
      </>
    ) : (
      <>
        {/* Not yet issued — existing placeholder */}
        <div
          className="p-8 rounded-xl text-center mb-5"
          style={{ background: "#F8F9FB", border: "2px dashed #E8EAED" }}
        >
          <Award size={40} className="mx-auto mb-3" style={{ color: "#C9A84C" }} />
          <h3 className="mb-2" style={{ color: "#0C1B33", fontWeight: 700 }}>Post-Program Report</h3>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>
            Your case log summary, CE documentation, and completion certificate will appear here within 72 hours of program completion.
          </p>
          <div
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-full text-xs font-semibold"
            style={{ background: "#FEF3C7", color: "#D97706" }}
          >
            <Clock size={12} /> Program not yet completed — {daysLeft} days remaining
          </div>
        </div>
        {/* Keep existing "What You'll Receive" list unchanged */}
        <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>What You'll Receive</p>
          {[
            "Case log summary with procedure codes",
            "CE certificate (40 credits — ADA recognized)",
            "Instructor evaluation & feedback",
            "Program completion letter (for credentialing)",
            "Digital badge for LinkedIn / website",
          ].map(item => (
            <div key={item} className="flex items-start gap-2 py-2 text-sm" style={{ color: "#374151" }}>
              <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#C9A84C" }} />
              {item}
            </div>
          ))}
        </div>
      </>
    )}
  </div>
)}
```

---

## Step 9 — Wire `DSODashboard.tsx` Completions Tab

The Completions tab iterates `dso.cohorts.flatMap(c => c.associates.map(...))`. The certificate PDF button is already stubbed in the JSX. Replace the static `<button>PDF</button>` with a real link.

**In the completions table row**, find:

```tsx
{a.completion === "Certified" ? (
  <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg font-semibold" style={{ background: "#0C1B33", color: "white" }}>
    <Download size={11} /> PDF
  </button>
) : (
  <span className="text-xs" style={{ color: "#9CA3AF" }}>Not issued</span>
)}
```

Replace with:

```tsx
{a.completion === "Certified" && a.certId ? (
  <a
    href={`${API}/certificates/${a.certId}/pdf`}
    target="_blank"
    rel="noreferrer"
    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg font-semibold"
    style={{ background: "#0C1B33", color: "white" }}
  >
    <Download size={11} /> PDF
  </a>
) : a.completion === "Certified" ? (
  <span className="text-xs" style={{ color: "#9CA3AF" }}>Generating...</span>
) : (
  <span className="text-xs" style={{ color: "#9CA3AF" }}>Not issued</span>
)}
```

> `a.certId` will be populated when Phase 5's `GET /cohorts/dso/:dsoId` endpoint is updated to join `certificates` on `booking_id` and include the cert `id` in the member response. Add to that query: `` certificates ( id ) `` joined via `booking_id`.

**Add `API` constant near top of `DSODashboard.tsx`:**

```typescript
const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";
```

---

## ✅ Phase 7 Test Checklist

Run `npm run dev` and test each in order.

---

### 1. Manual Certificate Issuance (Admin)

Use a real `booking_id` and `case_log_id` where the case log status is `admin_confirmed`:

```
POST http://localhost:3001/certificates
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "booking_id":  "<uuid>",
  "case_log_id": "<uuid>"
}
```

**Expected:** `201` with:
```json
{
  "id":           "uuid...",
  "booking_id":   "uuid...",
  "user_id":      "uuid...",
  "case_log_id":  "uuid...",
  "ce_credits":   16,
  "issued_at":    "2026-...",
  "pdf_url":      "<cert-uuid>.pdf",
  "case_summary": "{\"actual_cases\":8,\"case_types\":[...],\"ce_credits\":16}"
}
```

---

### 2. PDF Uploaded to Supabase Storage

- Open **Supabase Dashboard → Storage → certificates**
- Confirm `<cert-uuid>.pdf` appears in the bucket
- File size should be > 10 KB (typically 50–120 KB)

---

### 3. Certificate Row in Database

In **Supabase Table Editor → certificates**:
- Confirm row exists with correct `booking_id`, `user_id`, `case_log_id`
- `pdf_url` matches the file name in storage
- `case_summary` is valid JSON with `actual_cases`, `case_types`, `ce_credits`

---

### 4. Fetch Certificate by Booking (Dentist)

```
GET http://localhost:3001/certificates/booking/<booking-id>
Authorization: Bearer <dentist-token>
```

**Expected:** `200` with cert object

---

### 5. Dentist Cannot Access Another Dentist's Cert

```
GET http://localhost:3001/certificates/booking/<other-booking-id>
Authorization: Bearer <dentist-token>
```

**Expected:** `403 Access denied`

---

### 6. Download PDF via Signed URL

```
GET http://localhost:3001/certificates/<cert-id>/pdf
Authorization: Bearer <dentist-token>
```

**Expected:** `302` redirect to a Supabase signed URL → browser opens/downloads a valid PDF

Open the PDF and confirm:
- [ ] Dentist name correct (Dr. First Last)
- [ ] Program title correct (from booking snapshot)
- [ ] Destination correct (from booking snapshot)
- [ ] Dates correct (from booking snapshot)
- [ ] Instructor correct (from booking snapshot)
- [ ] Cases count matches `case_logs.actual_cases`
- [ ] CE credits correct (from CE_CREDITS_MAP)
- [ ] Cert ID (first 8 chars of UUID) visible on left panel
- [ ] Layout renders without overlapping text

---

### 7. Duplicate Prevention

Re-issue for the same booking:

```
POST http://localhost:3001/certificates
{ "booking_id": "<same-uuid>", "case_log_id": "<same-uuid>" }
```

**Expected:** `409 Certificate already exists for booking: ...`

---

### 8. Auto-Issue on Case Confirm

Confirm a case log (status must be `instructor_submitted`):

```
PUT http://localhost:3001/case-logs/<id>/confirm
Authorization: Bearer <admin-token>
```

Check server logs for: `[cert] Auto-issued for booking <uuid>`

Then verify:

```
GET http://localhost:3001/certificates/booking/<booking-id>
Authorization: Bearer <admin-token>
```

**Expected:** Certificate was auto-created without a separate `POST /certificates` call.

---

### 9. Frontend — DentistDashboard Report Tab (Certified)

- Log in as a dentist whose case log is `admin_confirmed` and cert exists
- Navigate to **Report** tab (`/dentist/report`)
- Should show green confirmation box with cert ID, CE credits, issued date
- **Download Certificate PDF** button opens/downloads a valid PDF
- `What You Received` list shows correct CE credit count

---

### 10. Frontend — DentistDashboard Report Tab (Not Yet Issued)

- Log in as a dentist with no cert yet
- Navigate to **Report** tab
- Should show the dashed placeholder with "72 hours" message and days remaining badge

---

### 11. Frontend — DSODashboard Completions Tab

- Log in as a DSO user
- Open **Completions** tab
- Associates with `Certified` status + a cert show a **PDF** download link
- Clicking it redirects to a signed URL → downloads correct associate cert
- Associates without a cert show **Not issued**

---

## Common Issues

| Problem | Fix |
|---|---|
| `pdf-lib` import error | Run `npm install pdf-lib @pdf-lib/fontkit` then restart `ts-node` |
| Storage upload `Bucket not found` | Confirm bucket name is exactly `certificates` (lowercase) in Supabase |
| `pdf_url` is null after insert | Check upload didn't fail — look for `[cert]` console.error lines in server logs |
| Signed URL returns `403` | Bucket must be **private** not public — signed URLs handle auth |
| CE credits showing default (16) | Add the program title exactly to `CE_CREDITS_MAP` in `issueCertificate.ts` |
| Auto-cert not triggering | Ensure `issueCertificate` import is at top of `caseLogs.ts` and the confirm handler is reached |
| PDF blank / zero bytes | `doc.save()` must be awaited — confirm `pdfBytes` is `Uint8Array` |
| `certId` undefined in DSO tab | The cohort endpoint (`GET /cohorts/dso/:dsoId`) needs to join `certificates(id)` via `booking_id` — update that Phase 5 query |
| Dentist token not found | Confirm `localStorage.getItem("river_token")` key matches what Phase 2 auth stores |

---

## Phase 7 Summary

| Deliverable | Status |
|---|---|
| `src/lib/pdf.ts` — A4 landscape PDF with booking snapshot data | ✅ |
| `src/lib/issueCertificate.ts` — shared logic, email, storage | ✅ |
| `src/routes/certificates.ts` — POST + 2× GET endpoints | ✅ |
| Auto-trigger wired into `PUT /case-logs/:id/confirm` | ✅ |
| Supabase Storage bucket `certificates` (private) | ✅ |
| 60-second signed URL redirect for download | ✅ |
| `DentistDashboard.tsx` report tab — cert fetch + download | ✅ |
| `DSODashboard.tsx` completions tab — per-associate PDF link | ✅ |
| Certificate issued email via `src/lib/email.ts` pattern | ✅ |
| 11-point test checklist | ✅ |

---

**Next: Phase 8 — Polish & Security** (rate limiting, CORS lock, input sanitization, error middleware, Railway deploy)
