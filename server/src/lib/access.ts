// src/lib/access.ts — shared access-control helpers
import { supabase } from "./supabase";

export interface AccessUser { id: string; role: string }

export const FORBIDDEN_BODY = { error: "Access denied", code: "FORBIDDEN" } as const;

/**
 * Can this user read data (certificates etc.) tied to the given booking?
 *  - admin  → always
 *  - dentist → only if bookings.user_id = user
 *  - dso    → only if the booking is a cohort member of a cohort owned by a DSO whose owner_id = user
 *  - others → never
 */
export async function canAccessBooking(user: AccessUser | undefined, bookingId: string): Promise<boolean> {
  if (!user || !bookingId) return false;
  if (user.role === "admin") return true;

  if (user.role === "dentist") {
    const { data } = await supabase
      .from("bookings")
      .select("id")
      .eq("id", bookingId)
      .eq("user_id", user.id)
      .maybeSingle();
    return !!data;
  }

  if (user.role === "dso") {
    // cohort_members.booking_id → cohorts.dso_id → dsos.owner_id
    const { data } = await supabase
      .from("cohort_members")
      .select("cohort_id, cohorts ( dso_id, dsos ( owner_id ) )")
      .eq("booking_id", bookingId);
    const rows: any[] = Array.isArray(data) ? data : data ? [data] : [];
    return rows.some(r => {
      const cohort = Array.isArray(r.cohorts) ? r.cohorts[0] : r.cohorts;
      const dso = Array.isArray(cohort?.dsos) ? cohort.dsos[0] : cohort?.dsos;
      return dso?.owner_id === user.id;
    });
  }

  return false;
}
