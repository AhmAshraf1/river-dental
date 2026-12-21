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

export const CERT_AUTO_GENERATE = () => process.env.CERT_AUTO_GENERATE === "true";

// Creates the certificate row without a PDF; an admin uploads the PDF later
// (PUT /certificates/:id/pdf). Idempotent per booking.
export async function createPendingCertificate(bookingId: string, caseLogId: string) {
  const { data: existing } = await supabase
    .from("certificates").select("id").eq("booking_id", bookingId).maybeSingle();
  if (existing) return existing;

  const [{ data: booking }, { data: caseLog }] = await Promise.all([
    supabase.from("bookings").select("id, user_id, program_title").eq("id", bookingId).single(),
    supabase.from("case_logs").select("actual_cases, case_types").eq("id", caseLogId).single(),
  ]);
  if (!booking || !caseLog) throw new Error("Booking or case log not found");

  const ceCredits = CE_CREDITS_MAP[booking.program_title ?? ""] ?? DEFAULT_CE_CREDITS;
  const { data: cert, error } = await supabase
    .from("certificates")
    .insert({
      booking_id:   bookingId,
      user_id:      booking.user_id,
      case_log_id:  caseLogId,
      ce_credits:   ceCredits,
      issued_at:    new Date().toISOString(),
      case_summary: JSON.stringify({
        actual_cases: caseLog.actual_cases,
        case_types:   caseLog.case_types,
        ce_credits:   ceCredits,
      }),
    })
    .select()
    .single();
  if (error || !cert) throw new Error("Failed to create certificate: " + error?.message);
  return cert;
}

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
      subject: "Your River Dental Training Certificate is Ready",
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
          <p style="color:#9CA3AF;font-size:12px;margin-top:32px;">— River Dental Training Team</p>
        </div>
      `,
    }).catch(err => console.error("[cert email error]", err));
  }

  return { ...cert, pdf_url: storagePath };
}