// src/lib/bookingDates.ts — start-date parsing and countdown helpers for bookings
const ISO_RE = /\d{4}-\d{2}-\d{2}/;

/** YYYY-MM-DD start date: application.date_start first, else first ISO date found in bookings.dates. */
export function bookingStartDate(booking: { dates?: string | null; applications?: any }): string | null {
  const app = Array.isArray(booking.applications) ? booking.applications[0] : booking.applications;
  const fromApp = typeof app?.date_start === "string" ? app.date_start.match(ISO_RE)?.[0] : null;
  if (fromApp) return fromApp;
  return booking.dates?.match(ISO_RE)?.[0] ?? null;
}

export function todayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Whole days from today (UTC) to start; min 0; null when unknown. */
export function daysUntil(start: string | null, now = new Date()): number | null {
  if (!start) return null;
  const diff = Math.round((Date.parse(`${start}T00:00:00Z`) - Date.parse(`${todayISO(now)}T00:00:00Z`)) / 86_400_000);
  return Number.isNaN(diff) ? null : Math.max(0, diff);
}
