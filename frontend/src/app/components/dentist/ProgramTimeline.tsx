import { Check, Circle, XCircle } from "lucide-react";

/**
 * Dentist program timeline. Derived ONLY from data the dentist portal already loads:
 *  - application: /applications/me   { status, applied_at }
 *  - booking:     /bookings/me       program.status, concierge.visa[]
 *  - certificate: /certificates/booking/:id   { issued_at }
 * A date is shown only when the data carries one (applied_at, bookingCreatedAt, certificate issued_at).
 * Approval, checklist and completion have no timestamp in the API, so none is shown.
 */
export type StepState = "done" | "current" | "upcoming" | "failed";
export interface DentistStep { id: string; label: string; state: StepState; date: string | null; note?: string }

export interface TimelineInput {
  application?: { status?: string | null; applied_at?: string | null } | null;
  bookingStatus?: string | null;
  bookingCreatedAt?: string | null;
  checklist?: { done: boolean }[];
  certificate?: { issued_at?: string | null } | null;
}

export function buildProgramTimeline(i: TimelineInput): DentistStep[] {
  const appStatus = i.application?.status ?? null;
  const bs = i.bookingStatus ?? null;
  const hasBooking = !!bs;
  const cancelled = bs === "cancelled";
  const hasCert = !!i.certificate;
  const completed = bs === "completed" || hasCert;
  const items = i.checklist ?? [];

  const applied = !!i.application || hasBooking;
  const approved = appStatus === "approved" || hasBooking;
  // lead_status enum uses "declined"; "rejected" kept for safety.
  const rejected = (appStatus === "declined" || appStatus === "rejected") && !hasBooking;
  const booked = hasBooking && !cancelled && (bs === "booked" || bs === "active" || completed);
  const checklistDone = items.length > 0 && items.every(c => c.done);

  const raw: { id: string; label: string; done: boolean; failed?: boolean; date: string | null; note?: string }[] = [
    { id: "applied", label: "Applied", done: applied, date: i.application?.applied_at ?? null },
    { id: "approved", label: rejected ? "Application not approved" : "Approved", done: approved, failed: rejected, date: null },
    { id: "booked", label: cancelled ? "Booking cancelled" : "Booked", done: booked, failed: cancelled, date: i.bookingCreatedAt ?? null },
    { id: "checklist", label: "Pre-travel checklist done", done: checklistDone || completed, date: null },
    { id: "completed", label: "Program completed", done: completed, date: null },
    { id: "certificate", label: "Certificate issued", done: hasCert, date: i.certificate?.issued_at ?? null },
  ];

  let currentAssigned = false;
  return raw.map(s => {
    let state: StepState;
    if (s.failed) state = "failed";
    else if (s.done) state = "done";
    else if (!currentAssigned && !rejected && !cancelled) { state = "current"; currentAssigned = true; }
    else state = "upcoming";
    return { id: s.id, label: s.label, state, date: s.date };
  });
}

export function formatStepDate(d: string): string {
  const t = new Date(d);
  if (isNaN(t.getTime())) return "";
  return t.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function ProgramTimeline(props: TimelineInput) {
  const steps = buildProgramTimeline(props);
  return (
    <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
      <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Your Program Timeline</p>
      <ol aria-label="Program timeline" className="m-0 p-0 list-none">
        {steps.map((s, i) => {
          const isLast = i === steps.length - 1;
          const color = s.state === "failed" ? "#DC2626" : s.state === "done" ? "#16A34A" : s.state === "current" ? "#C9A84C" : "#D1D5DB";
          return (
            <li key={s.id} className="flex gap-3" aria-current={s.state === "current" ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: s.state === "done" ? "#16A34A" : s.state === "failed" ? "#DC2626" : "white",
                    border: s.state === "done" || s.state === "failed" ? "none" : `2px solid ${color}`,
                  }}>
                  {s.state === "done" && <Check size={11} color="white" strokeWidth={3} />}
                  {s.state === "failed" && <XCircle size={13} color="white" />}
                  {s.state === "current" && <Circle size={7} fill="#C9A84C" color="#C9A84C" />}
                </span>
                {!isLast && <span className="w-0.5 flex-1 min-h-[16px]" style={{ background: s.state === "done" ? "#16A34A" : "#E5E7EB" }} />}
              </div>
              <div className="pb-3 min-w-0">
                <p className="text-sm leading-5" style={{
                  color: s.state === "failed" ? "#DC2626" : s.state === "upcoming" ? "#9CA3AF" : "#0C1B33",
                  fontWeight: s.state === "upcoming" ? 500 : 600,
                }}>
                  {s.label}
                  <span className="sr-only"> ({s.state === "failed" ? "ended" : s.state})</span>
                </p>
                {s.date && formatStepDate(s.date) && <p className="text-xs" style={{ color: "#6B7280" }}>{formatStepDate(s.date)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
