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
  page.drawText("INSTITUTE",{ x: 30, y: height - 132, size: 11, font: regular, color: gold});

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
    x: rx, y: height - 70, size: 11, font: bold, color: gold,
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
      x: detailX, y: detailY, size: 7.5, font: bold, color: gold,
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