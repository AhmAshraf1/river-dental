// Booking helpers shared by admin lead approval, the manual "create booking" action and signup auto-link.
import { supabase } from "./supabase";
import { escapeLike } from "./migration";

export interface BookableApplication {
  id: string;
  email?: string | null;
  procedure_interest?: string | null;
  destination?: string | null;
  date_start?: string | null;
  date_end?: string | null;
  budget?: number | string | null;
}

/** Finds a user id by email (case-insensitive, literal match). */
export async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data } = await supabase
    .from("users")
    .select("id")
    .ilike("email", escapeLike(email.trim()))
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * Creates the booking for an approved application. Idempotent: if a booking already exists for the
 * application its id is returned with created=false. bookingId is null only when the insert failed.
 */
export async function createBookingForApplication(
  application: BookableApplication,
  userId: string,
): Promise<{ bookingId: string | null; created: boolean }> {
  const { data: existingBooking } = await supabase
    .from("bookings")
    .select("id")
    .eq("application_id", application.id)
    .maybeSingle();
  if (existingBooking) return { bookingId: existingBooking.id as string, created: false };

  const startDate = application.date_start ? new Date(application.date_start) : null;
  const daysUntil = startDate
    ? Math.max(0, Math.ceil((startDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const snapshotDates =
    application.date_start || application.date_end
      ? `${application.date_start ?? "TBD"}${application.date_end ? ` to ${application.date_end}` : ""}`
      : "TBD";

  const { data: inserted, error } = await supabase
    .from("bookings")
    .insert({
      application_id: application.id,
      user_id: userId,
      status: "active",
      payment_status: "pending",
      program_title: application.procedure_interest ?? "Custom Program",
      destination: application.destination ?? "TBD",
      dates: snapshotDates,
      days_until: daysUntil,
      total_price: application.budget ?? null,
      deposit_amount: application.budget ? Number(application.budget) * 0.2 : null,
      minimum_cases: 0,
      expected_cases: 0,
      case_types: application.procedure_interest ? [application.procedure_interest] : [],
    })
    .select("id")
    .single();

  if (error) {
    console.error("[bookings] create failed:", error.message);
    return { bookingId: null, created: false };
  }
  return { bookingId: (inserted?.id as string | undefined) ?? null, created: true };
}

/** The user's newest non-cancelled booking (pending/booked/active/completed), or null. */
export async function findCurrentBookingId(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("bookings")
    .select("id")
    .eq("user_id", userId)
    .in("status", ["booked", "active", "pending", "completed"])
    .order("created_at", { ascending: false })
    .limit(1);
  const row = Array.isArray(data) ? data[0] : data;
  return (row?.id as string | undefined) ?? null;
}
