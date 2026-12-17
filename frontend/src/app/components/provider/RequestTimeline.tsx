import { useId, useState } from "react";
import { Check, ChevronDown, Circle, XCircle } from "lucide-react";

/**
 * Timeline + event derivation for provider requests / projects.
 * Everything is derived ONLY from fields the /provider/* GET endpoints return.
 * A step's date is null (and therefore not rendered) when the API gives no
 * timestamp that unambiguously corresponds to it.
 */

export type TimelineSource = "request" | "project" | "history";

export interface TimelineItem {
  key: string;
  source: TimelineSource;
  title: string;
  /** provider_requests.status (requests only) */
  requestStatus?: string | null;
  /** provider_projects.status (projects / history) */
  projectStatus?: string | null;
  /** proposals.status */
  proposalStatus?: string | null;
  /** request.routed_at (requests) */
  routedAt?: string | null;
  /** proposals.submitted_at, falling back to project.created_at */
  submittedAt?: string | null;
  /** proposals.sent_to_applicant_at */
  sentAt?: string | null;
  /** project.start_date (date only) */
  startDate?: string | null;
  /** project.updated_at: time of the last status change */
  updatedAt?: string | null;
  /** project.cancellation_reason */
  reason?: string | null;
}

export type StepState = "done" | "current" | "upcoming" | "failed";
export interface TimelineStep { id: string; label: string; state: StepState; date: string | null; note?: string | null }

const TERMINAL_PROJECT = ["cancelled", "declined", "expired"];

/** Normalise raw API rows into TimelineItems. */
export function requestToItem(r: any): TimelineItem {
  return {
    key: `req:${r.id}`, source: "request",
    title: [r.specialty, r.country].filter(Boolean).join(" · ") || "New request",
    requestStatus: r.status, proposalStatus: r.proposalStatus ?? null,
    routedAt: r.submittedAt ?? null, submittedAt: r.submittedAt ?? null,
  };
}
export function projectToItem(p: any, source: "project" | "history" = "project"): TimelineItem {
  return {
    key: `proj:${p.id}`, source,
    title: p.applicantName || "Project",
    projectStatus: p.status ?? null, proposalStatus: p.proposalStatus ?? null,
    submittedAt: p.proposalSubmittedAt ?? p.createdAt ?? null,
    sentAt: p.proposalSentAt ?? null, startDate: p.startDate ?? null,
    updatedAt: p.updatedAt ?? p.date ?? null, reason: p.reason ?? null,
  };
}

function terminalOf(it: TimelineItem): { label: string; kind: string } | null {
  const ps = it.proposalStatus;
  if (it.projectStatus === "cancelled") {
    return ps === "withdrawn" || /withdrawn/i.test(it.reason ?? "")
      ? { label: "Withdrawn", kind: "withdrawn" } : { label: "Cancelled", kind: "cancelled" };
  }
  if (it.projectStatus === "declined") return { label: "Rejected", kind: "rejected" };
  if (it.projectStatus === "expired") return { label: "Expired", kind: "expired" };
  // Request is back in "routed" after the proposal was withdrawn / rejected
  if (!it.projectStatus && ps === "withdrawn") return { label: "Withdrawn", kind: "withdrawn" };
  if (!it.projectStatus && ps === "rejected_by_admin") return { label: "Rejected", kind: "rejected" };
  return null;
}

export function buildTimeline(it: TimelineItem): TimelineStep[] {
  const submittedDate = it.submittedAt ?? it.routedAt ?? null;
  const ps = it.projectStatus ?? null;
  const term = terminalOf(it);

  // Furthest stage reached: 0 submitted, 1 under review, 2 proposal sent, 3 accepted, 4 scheduled, 5 completed
  let reached = 0;
  if (it.proposalStatus === "pending_admin_review" || ps === "awaiting_admin" || it.requestStatus === "proposal_submitted") reached = 1;
  if (it.proposalStatus === "sent_to_applicant" || ps === "awaiting_applicant" || it.sentAt) reached = 2;
  if (it.proposalStatus === "accepted" || ps === "confirmed" || it.requestStatus === "matched") reached = 3;
  if (ps === "confirmed" && it.startDate) reached = 4;
  if (ps === "completed") reached = 5;
  // Negative end: the line stops at the last stage the proposal reached (a project always went through review)
  if (term) reached = it.sentAt ? 2 : 1;

  const labels = ["Submitted", "Under review", "Proposal sent", "Accepted", "Scheduled", "Completed"];
  const dates: (string | null)[] = [
    submittedDate,
    null, // review has no timestamp of its own
    it.sentAt ?? null,
    // acceptance time is only knowable while the project's last update IS the confirmation
    ps === "confirmed" ? it.updatedAt ?? null : null,
    it.startDate ?? null,
    ps === "completed" ? it.updatedAt ?? null : null,
  ];

  const steps: TimelineStep[] = [];
  const last = term ? reached : 5;
  for (let i = 0; i <= last; i++) {
    let state: StepState;
    if (term) state = "done";
    else if (ps === "completed") state = "done";
    else if (i < reached) state = "done";
    else if (i === reached) state = "current";
    else state = "upcoming";
    steps.push({ id: labels[i].toLowerCase().replace(/\s/g, "-"), label: labels[i], state, date: dates[i] });
  }
  if (term) {
    steps.push({ id: term.kind, label: term.label, state: "failed", date: it.updatedAt && ps ? it.updatedAt : null, note: it.reason ?? null });
  }
  return steps;
}

export function formatStepDate(d: string): string {
  const t = new Date(d);
  if (isNaN(t.getTime())) return "";
  return t.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// ── Notification events ─────────────────────────────────────────────
export interface ProviderEvent { id: string; at: number; text: string; tone: "info" | "success" | "danger" }

export function buildEvents(items: TimelineItem[], max = 20): ProviderEvent[] {
  const out: ProviderEvent[] = [];
  const add = (id: string, iso: string | null | undefined, text: string, tone: ProviderEvent["tone"]) => {
    if (!iso) return;
    const at = new Date(iso).getTime();
    if (!isNaN(at)) out.push({ id, at, text, tone });
  };
  for (const it of items) {
    const t = it.title;
    if (it.source === "request") {
      add(`${it.key}:routed`, it.routedAt, `New request received: ${t}`, "info");
      continue;
    }
    add(`${it.key}:submitted`, it.submittedAt, `Proposal submitted for ${t}`, "info");
    add(`${it.key}:sent`, it.sentAt, `Proposal sent to applicant for ${t}`, "info");
    const term = terminalOf(it);
    if (it.projectStatus === "confirmed") add(`${it.key}:accepted`, it.updatedAt, `Proposal accepted for ${t}`, "success");
    else if (it.projectStatus === "completed") add(`${it.key}:completed`, it.updatedAt, `Project completed for ${t}`, "success");
    else if (term) add(`${it.key}:${term.kind}`, it.updatedAt, `Proposal ${term.label.toLowerCase()} for ${t}`, "danger");
  }
  return out.sort((a, b) => b.at - a.at).slice(0, max);
}

// ── UI ──────────────────────────────────────────────────────────────
export function TimelineToggle({ open, onToggle, controlsId }: { open: boolean; onToggle: () => void; controlsId: string }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={controlsId}
      className="inline-flex items-center gap-1 text-xs font-semibold rounded-md px-2 py-1 min-h-10 lg:min-h-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]"
      style={{ color: "#1A3A6B" }}>
      {open ? "Hide timeline" : "Show timeline"}
      <ChevronDown size={13} className="transition-transform" style={{ transform: open ? "rotate(180deg)" : "none" }} />
    </button>
  );
}

export function TimelineSteps({ item, id }: { item: TimelineItem; id?: string }) {
  const steps = buildTimeline(item);
  return (
    <ol id={id} aria-label={`Timeline for ${item.title}`} className="m-0 p-0 list-none">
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
              {s.note && <p className="text-xs break-words" style={{ color: "#DC2626" }}>Reason: {s.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Self-contained collapsible timeline (own open state). */
export default function RequestTimeline({ item, defaultOpen = false }: { item: TimelineItem; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div>
      <TimelineToggle open={open} onToggle={() => setOpen(o => !o)} controlsId={id} />
      {open && <div className="mt-2 pl-1"><TimelineSteps item={item} id={id} /></div>}
    </div>
  );
}
