// src/lib/certNumber.ts
export function generateCertNumber(bookingId: string): string {
    const year   = new Date().getFullYear();
    const suffix = bookingId.replace(/-/g, "").slice(0, 6).toUpperCase();
    return `RDI-${year}-${suffix}`;
  }