import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import { useLocation } from "react-router";
import {
  Inbox, Briefcase, History as HistoryIcon, TrendingUp, ShieldCheck,
  CheckCircle2, Clock, AlertCircle, Mail, Send, XCircle,
} from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { apiCallCoded, NOT_AVAILABLE_MSG as MIGRATION_MSG } from "../../../lib/apiCode";
import { toCsv, downloadCsv, localDateStamp } from "../../../lib/csv";
import AppModal from "../../components/ui/AppModal";
import ReasonDialog from "../../components/ui/ReasonDialog";
import { CountryPicker } from "../../components/ui/CountrySelect";
import { useAuth } from "../../../context/AuthContext";
import NotificationsBell from "../../components/provider/NotificationsBell";
import RequestTimeline, {
  TimelineToggle, TimelineSteps, requestToItem, projectToItem, buildEvents,
} from "../../components/provider/RequestTimeline";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const SUPPORT_EMAIL = "team@riverdentaltraining.co.uk";

const TABS = [
  { id: "overview", label: "Overview",        icon: ShieldCheck },
  { id: "requests",  label: "New Requests",    icon: Inbox },
  { id: "projects",  label: "Active Projects", icon: Briefcase },
  { id: "history",   label: "History",         icon: HistoryIcon },
  { id: "earnings",  label: "Earnings",        icon: TrendingUp },
  { id: "profile",   label: "Profile Status",  icon: ShieldCheck },
];

const pathToTab: Record<string, string> = {
  "/provider":          "overview",
  "/provider/requests": "requests",
  "/provider/projects": "projects",
  "/provider/history":  "history",
  "/provider/earnings": "earnings",
  "/provider/profile":  "profile",
};

const OUTCOME_STYLES: Record<string, { bg: string; text: string }> = {
  Completed: { bg: "#16A34A15", text: "#16A34A" },
  Cancelled: { bg: "#FEF2F2",   text: "#DC2626" },
  Declined:  { bg: "#FEF2F2",   text: "#DC2626" },
  Expired:   { bg: "#F3F4F6",   text: "#9CA3AF" },
};

const PROJECT_STAGE_LABEL: Record<string, string> = {
  awaiting_admin:     "Proposal submitted — awaiting admin review",
  awaiting_applicant: "Sent to applicant — awaiting their decision",
  confirmed:          "Confirmed",
};

const PROJECT_STAGE_STYLE: Record<string, { bg: string; text: string }> = {
  awaiting_admin:     { bg: "#FEF3C7", text: "#D97706" },
  awaiting_applicant: { bg: "#EFF6FF", text: "#2563EB" },
  confirmed:          { bg: "#16A34A15", text: "#16A34A" },
};

// ── Support block — persistent, shown on every tab ─────────────────
function SupportBlock() {
  return (
    <div className="rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-4 flex-wrap"
      style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#B4530915" }}>
          <Mail size={16} style={{ color: "#B45309" }} />
        </div>
        <div>
          <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Need help with a request or proposal?</p>
          <p className="text-xs" style={{ color: "#9CA3AF" }}>Our provider success team responds within 24 hours.</p>
        </div>
      </div>
      <a href={`mailto:${SUPPORT_EMAIL}`}
        className="flex items-center gap-2 text-sm px-4 py-2 min-h-10 max-w-full rounded-lg font-semibold break-all"
        style={{ background: "#0C1B33", color: "white" }}>
        <Mail size={13} className="shrink-0" /> {SUPPORT_EMAIL}
      </a>
    </div>
  );
}

// ── Submit proposal modal ───────────────────────────────────────────
function ProposalModal({ request, proposal, userId, onClose, onSubmitted }: {
  request: any; proposal?: any; userId: string; onClose: () => void; onSubmitted: () => void;
}) {
  const editing = !!proposal?.id;
  const initial = {
    pricing: editing && proposal.pricing != null ? String(proposal.pricing) : "",
    proposedDates: editing ? proposal.proposedDates ?? "" : "",
    terms: editing ? proposal.terms ?? "" : "",
    notes: editing ? proposal.notes ?? "" : "",
  };
  const draftKey = `rd_proposal_draft_${userId}_${editing ? `edit-${proposal.id}` : request.id}`;

  const [pricing, setPricing]           = useState(initial.pricing);
  const [proposedDates, setProposedDates] = useState(initial.proposedDates);
  const [terms, setTerms]               = useState(initial.terms);
  const [notes, setNotes]               = useState(initial.notes);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const [restored, setRestored]         = useState(false);
  const [saved, setSaved]               = useState(false);
  const hydrated = useRef(false);

  // Restore a saved draft once on open
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === "object") {
          setPricing(String(d.pricing ?? ""));
          setProposedDates(String(d.proposedDates ?? ""));
          setTerms(String(d.terms ?? ""));
          setNotes(String(d.notes ?? ""));
          setRestored(true);
        }
      }
    } catch { /* ignore corrupt/unavailable storage */ }
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced autosave (skipped while untouched/identical to the starting values)
  useEffect(() => {
    if (!hydrated.current || submitting) return;
    const t = setTimeout(() => {
      try {
        const same = pricing === initial.pricing && proposedDates === initial.proposedDates && terms === initial.terms && notes === initial.notes;
        if (same) { localStorage.removeItem(draftKey); setSaved(false); return; }
        localStorage.setItem(draftKey, JSON.stringify({ pricing, proposedDates, terms, notes }));
        setSaved(true);
      } catch { /* storage full/blocked */ }
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricing, proposedDates, terms, notes, submitting]);

  const clearDraft = () => { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } };
  const discardDraft = () => {
    clearDraft();
    setPricing(initial.pricing); setProposedDates(initial.proposedDates); setTerms(initial.terms); setNotes(initial.notes);
    setRestored(false); setSaved(false);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!pricing || !(Number(pricing) > 0) || Number(pricing) > 1_000_000) { setError("Enter a valid price (up to 1,000,000)."); return; }
    if (!proposedDates.trim())            { setError("Proposed dates are required."); return; }
    if (!terms.trim())                    { setError("Terms are required."); return; }

    setSubmitting(true);
    setError(null);
    const res = await apiCall(
      editing ? "PUT" : "POST",
      editing ? `/provider/proposals/${proposal.id}` : `/provider/requests/${request.id}/proposals`,
      {
        pricing: Number(pricing),
        proposed_dates: proposedDates.trim(),
        terms: terms.trim(),
        notes: notes.trim() || undefined,
      },
    );
    setSubmitting(false);

    if (!res.ok) { setError(res.error ?? (editing ? "Failed to save changes." : "Failed to submit proposal.")); return; }
    clearDraft();
    onSubmitted();
  };

  const inputClass = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };

  const dirty = pricing !== initial.pricing || proposedDates !== initial.proposedDates || terms !== initial.terms || notes !== initial.notes;

  return (
    <AppModal open onClose={onClose} title={editing ? "Edit Proposal" : "Submit Proposal"}
      description={[request.applicantName, request.specialty, request.country].filter(Boolean).join(" · ")}
      dirty={dirty && !submitting} busy={submitting}
      footer={({ requestClose }) => (
        <div className="flex flex-wrap justify-end gap-2">
          <button onClick={requestClose} disabled={submitting} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={submitting}
            className="flex items-center gap-2 px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold"
            style={{ background: submitting ? "#9CA3AF" : "#0C1B33", color: "white" }}>
            <Send size={13} /> {editing ? (submitting ? "Saving…" : "Save Changes") : (submitting ? "Submitting…" : "Submit Proposal")}
          </button>
        </div>
      )}>
  {restored && (
    <div className="mb-3 flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-lg" style={{ background: "#F8F9FB", color: "#6B7280" }}>
      <span>Draft restored</span>
      <button type="button" onClick={discardDraft} disabled={submitting} className="font-semibold underline" style={{ color: "#0C1B33" }}>Discard draft</button>
    </div>
  )}
  <div className="space-y-4">
    <div>
      <label htmlFor="pm-pricing" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Pricing (USD) *</label>
      <input id="pm-pricing" type="number" inputMode="decimal" step="0.01" min={1} max={1000000} className={inputClass} style={inputStyle}
        value={pricing} onChange={(e) => setPricing(e.target.value)} placeholder="e.g. 4200" />
    </div>
    <div>
      <label htmlFor="pm-dates" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Proposed Dates *</label>
      <input id="pm-dates" maxLength={200} className={inputClass} style={inputStyle}
        value={proposedDates} onChange={(e) => setProposedDates(e.target.value)} placeholder="e.g. March 10–14, 2026" />
    </div>
    <div>
      <label htmlFor="pm-terms" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Terms *</label>
      <textarea id="pm-terms" maxLength={2000} className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
        value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Deposit, cancellation terms, what's included..." />
    </div>
    <div>
      <label htmlFor="pm-notes" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Additional Notes</label>
      <textarea id="pm-notes" maxLength={2000} className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={2}
        value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes for admin review..." />
    </div>
  </div>

  {saved && <p className="mt-2 text-[11px]" style={{ color: "#9CA3AF" }} aria-live="polite">Draft saved</p>}

  {error && (
    <div role="alert" className="mt-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
      {error}
    </div>
  )}
    </AppModal>
  );
}

const CR_STATUS_STYLE: Record<string, { bg: string; text: string }> = {
  pending:  { bg: "#FEF3C7",   text: "#D97706" },
  approved: { bg: "#16A34A15", text: "#16A34A" },
  rejected: { bg: "#FEF2F2",   text: "#DC2626" },
};
const CR_LABELS: Record<string, string> = {
  contactName: "Contact name", contactRole: "Contact role", email: "Email", phone: "Phone", country: "Country",
  specialties: "Specialties", capacityNote: "Capacity note", payoutDetailsReady: "Payout details ready", note: "Note",
};
const fmtChange = (v: unknown) => Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v ?? "");

const PAYOUT_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  paid:    { bg: "#16A34A15", text: "#16A34A", label: "Paid" },
  pending: { bg: "#FEF3C7",   text: "#D97706", label: "Pending" },
  partial: { bg: "#EFF6FF",   text: "#2563EB", label: "Partially paid" },
};

const RANGES = [
  { id: "3m", label: "Last 3 months" },
  { id: "6m", label: "Last 6 months" },
  { id: "12m", label: "Last 12 months" },
  { id: "all", label: "All time" },
];

// ── Profile change request modal ────────────────────────────────────
function ChangeRequestModal({ profile, onClose, onSubmitted }: { profile: any; onClose: () => void; onSubmitted: () => void }) {
  const initialSpecialties: string = (profile.specialties ?? []).join(", ");
  const [contactName, setContactName] = useState(profile.contactName ?? "");
  const [contactRole, setContactRole] = useState(profile.contactRole ?? "");
  const [email, setEmail]             = useState(profile.email ?? "");
  const [phone, setPhone]             = useState(profile.phone ?? "");
  const [country, setCountry]         = useState(profile.country ?? "");
  const [specialties, setSpecialties] = useState<string>(initialSpecialties);
  const [capacityNote, setCapacityNote] = useState("");
  const [payoutReady, setPayoutReady] = useState(false);
  const [note, setNote]               = useState("");
  const [busy, setBusy]               = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const payoutAlreadyDone = profile.payoutDetailsStatus === "complete" || !!profile.profileCompletion?.payout_details;
  const specList = specialties.split(",").map((x) => x.trim()).filter(Boolean);

  // Only fields that differ from the current profile are sent.
  const buildChanges = () => {
    const c: Record<string, unknown> = {};
    if (contactName.trim() && contactName.trim() !== (profile.contactName ?? "")) c.contactName = contactName.trim();
    if (contactRole.trim() && contactRole.trim() !== (profile.contactRole ?? "")) c.contactRole = contactRole.trim();
    if (email.trim() && email.trim().toLowerCase() !== (profile.email ?? "").toLowerCase()) c.email = email.trim();
    if (phone.trim() && phone.trim() !== (profile.phone ?? "")) c.phone = phone.trim();
    if (country.trim() && country.trim() !== (profile.country ?? "")) c.country = country.trim();
    if (specList.length && specList.join("|") !== (profile.specialties ?? []).join("|")) c.specialties = specList;
    if (capacityNote.trim()) c.capacityNote = capacityNote.trim();
    if (payoutReady && !payoutAlreadyDone) c.payoutDetailsReady = true;
    return c;
  };
  const changes = buildChanges();
  const dirty = Object.keys(changes).length > 0 || !!note.trim();

  const submit = async () => {
    if (busy) return;
    if (Object.keys(changes).length === 0) { setError("Change at least one field before submitting."); return; }
    if (specList.length > 20 || specList.some((x) => x.length > 60)) { setError("Up to 20 specialties, each 60 characters or fewer."); return; }
    setBusy(true); setError(null);
    const res = await apiCallCoded("POST", "/provider/profile-change-requests", { ...changes, ...(note.trim() ? { note: note.trim() } : {}) });
    setBusy(false);
    if (res.ok) { onSubmitted(); return; }
    setError(res.code === "MIGRATION_REQUIRED" ? MIGRATION_MSG
      : res.code === "PENDING_EXISTS" ? "You already have a change request awaiting review."
      : res.error ?? "Could not submit your request.");
  };

  const inputClass = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };
  const label = (id: string, text: string) => <label htmlFor={id} className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>{text}</label>;

  return (
    <AppModal open onClose={onClose} title="Request a profile change"
      description="Changes are reviewed by the River Dental Training team before they appear on your profile."
      dirty={dirty && !busy} busy={busy}
      footer={({ requestClose }) => (
        <div className="flex flex-wrap justify-end gap-2">
          <button onClick={requestClose} disabled={busy} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
          <button onClick={submit} disabled={busy} className="flex items-center gap-2 px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold"
            style={{ background: busy ? "#9CA3AF" : "#0C1B33", color: "white" }}>
            <Send size={13} /> {busy ? "Submitting…" : "Submit request"}
          </button>
        </div>
      )}>
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>{label("cr-name", "Contact name")}<input id="cr-name" maxLength={120} className={inputClass} style={inputStyle} value={contactName} onChange={(e) => setContactName(e.target.value)} /></div>
          <div>{label("cr-role", "Contact role")}<input id="cr-role" maxLength={120} className={inputClass} style={inputStyle} value={contactRole} onChange={(e) => setContactRole(e.target.value)} /></div>
          <div>{label("cr-email", "Email")}<input id="cr-email" type="email" maxLength={200} className={inputClass} style={inputStyle} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div>{label("cr-phone", "Phone")}<input id="cr-phone" type="tel" maxLength={20} className={inputClass} style={inputStyle} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+20 100 123 4567" /></div>
        </div>
        <div>
          {label("cr-country", "Country")}
          <CountryPicker id="cr-country" value={country} onChange={(name) => setCountry(name)} />
        </div>
        <div>
          {label("cr-spec", "Specialties (comma separated)")}
          <input id="cr-spec" className={inputClass} style={inputStyle} value={specialties} onChange={(e) => setSpecialties(e.target.value)} placeholder="Implantology, Endodontics" />
          {specList.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {specList.map((x, i) => <span key={`${x}-${i}`} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "#C9A84C20", color: "#0C1B33" }}>{x}</span>)}
            </div>
          )}
        </div>
        <div>
          {label("cr-capacity", "Capacity note")}
          <textarea id="cr-capacity" maxLength={500} rows={2} className={inputClass} style={{ ...inputStyle, resize: "none" }} value={capacityNote}
            onChange={(e) => setCapacityNote(e.target.value)} placeholder="e.g. We can host up to 4 trainees per month" />
        </div>
        {!payoutAlreadyDone && (
          <label className="flex items-center gap-2 text-sm" style={{ color: "#374151" }}>
            <input type="checkbox" checked={payoutReady} onChange={(e) => setPayoutReady(e.target.checked)} />
            My payout details are ready to be verified
          </label>
        )}
        <div>
          {label("cr-note", "Note to the team")}
          <textarea id="cr-note" maxLength={1000} rows={2} className={inputClass} style={{ ...inputStyle, resize: "none" }} value={note}
            onChange={(e) => setNote(e.target.value)} placeholder="Optional context for the reviewer" />
        </div>
      </div>
      {error && (
        <div role="alert" className="mt-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>{error}</div>
      )}
    </AppModal>
  );
}

export default function ProviderDashboard() {
  const location = useLocation();
  const [tab, setTab] = useState(pathToTab[location.pathname] ?? "overview");
  const [proposalTarget, setProposalTarget] = useState<any>(null);

  useEffect(() => {
    setTab(pathToTab[location.pathname] ?? "overview");
  }, [location.pathname]);

  const { data: profile,  loading: profileLoading,  error: profileError } = useApi<any>("/provider/me");
  const { data: metrics,  loading: metricsLoading, refetch: refetchMetrics } = useApi<any>("/provider/metrics");
  const { data: requests, loading: requestsLoading, refetch: refetchRequests } = useApi<any[]>("/provider/requests?status=new");
  const { data: projects, loading: projectsLoading, refetch: refetchProjects } = useApi<any[]>("/provider/projects?status=active");
  const { data: history,  loading: historyLoading  } = useApi<any[]>("/provider/history");
  const [earningsRange, setEarningsRange] = useState("6m");
  const { data: earnings, loading: earningsLoading, error: earningsError } = useApi<any[]>(`/provider/earnings?range=${earningsRange}`);
  const { data: changeData, refetch: refetchChanges } = useApi<{ items: any[]; notInstalled?: boolean }>("/provider/profile-change-requests");
  const changeRequests = changeData?.items ?? [];
  const hasPendingChange = changeRequests.some((c) => c.status === "pending");
  const [changeOpen, setChangeOpen] = useState(false);
  const [changeNotice, setChangeNotice] = useState<string | null>(null);

  const [declineTarget, setDeclineTarget] = useState<any>(null);
  const [declinedIds, setDeclinedIds]     = useState<Set<string>>(new Set());
  const [declineError, setDeclineError]   = useState<string | null>(null);
  const declineRequest = async (reason: string) => {
    if (!declineTarget) return;
    const id = declineTarget.id;
    setDeclineError(null);
    const res = await apiCallCoded("POST", `/provider/requests/${id}/decline`, reason ? { reason } : {});
    if (res.ok) {
      setDeclinedIds((prev) => new Set(prev).add(id));
      setDeclineTarget(null);
      refetchRequests();
      refetchMetrics();
    } else {
      setDeclineTarget(null);
      setDeclineError(res.code === "MIGRATION_REQUIRED" ? MIGRATION_MSG
        : res.code === "NOT_DECLINABLE" ? "This request can no longer be declined."
        : res.error ?? "Could not decline this request.");
      if (res.code === "NOT_DECLINABLE") refetchRequests();
    }
  };
  const visibleRequests = (requests ?? []).filter((r: any) => !declinedIds.has(r.id));

  const exportEarningsCsv = () => {
    const rows = (earnings ?? []) as Record<string, unknown>[];
    const csv = toCsv(rows, [
      { key: "key", label: "Month", format: (v, r) => String(v ?? r.month ?? "") },
      { key: "earnings", label: "Earned (USD)" },
      { key: "paid", label: "Paid (USD)" },
      { key: "pending", label: "Pending (USD)" },
      { key: "payoutStatus", label: "Payout status", format: (v) => (v ? (PAYOUT_STYLE[String(v)]?.label ?? String(v)) : "") },
    ]);
    downloadCsv(`provider-earnings-${earningsRange}-${localDateStamp()}.csv`, csv);
  };

  const { user } = useAuth();
  const [openTimelines, setOpenTimelines] = useState<Set<string>>(new Set());
  const toggleTimeline = (key: string) =>
    setOpenTimelines((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  // Same derivation feeds the notifications bell (history first so the newest state of a project wins on id clash)
  const notificationEvents = useMemo(() => buildEvents([
    ...(requests ?? []).map(requestToItem),
    ...(projects ?? []).map((p: any) => projectToItem(p, "project")),
    ...(history ?? []).map((h: any) => projectToItem({ ...h, status: h.status }, "history")),
  ]), [requests, projects, history]);

  const [editTarget, setEditTarget] = useState<any>(null);
  const [withdrawing, setWithdrawing]       = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<string | null>(null);
  const [withdrawError, setWithdrawError]   = useState<string | null>(null);
  const closeWithdraw = () => {
    if (withdrawing) return;
    setWithdrawTarget(null);
    setWithdrawError(null);
  };
  const confirmWithdraw = async () => {
    if (!withdrawTarget || withdrawing) return;
    const proposalId = withdrawTarget;
    setWithdrawing(proposalId);
    setWithdrawError(null);
    const res = await apiCall("POST", `/provider/proposals/${proposalId}/withdraw`);
    setWithdrawing(null);
    if (res.ok) {
      setWithdrawTarget(null);
      refetchProjects();
      refetchRequests();
    } else {
      setWithdrawError(res.error ?? "Could not withdraw this proposal. Please try again.");
    }
  };

  const loading = profileLoading || metricsLoading;

  if (loading) return (
    <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading provider portal…</div>
  );

  if (!profile) return (
    <div className="max-w-md mx-auto mt-20 p-6 rounded-2xl border text-center"
      style={{ borderColor: "#FECACA", background: "#FEF2F2" }}>
      <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#FEE2E2" }}>
        <AlertCircle size={22} style={{ color: "#DC2626" }} />
      </div>
      <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>Provider profile not found</p>
      <p className="text-sm" style={{ color: "#6B7280" }}>
        {profileError === "404"
          ? "No provider organization is linked to this account. Contact the admin team to set one up."
          : "Could not connect to the server. Please check your connection and try again."}
      </p>
    </div>
  );

  const verified = profile.verificationStatus === "verified";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ── 3.1 Header ── */}
      <div className="rounded-2xl p-5 sm:p-6 flex items-start justify-between gap-4 flex-wrap"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#C9A84C" }}>Training Provider</p>
          <h2 className="text-white mb-1" style={{ fontSize: "1.3rem", fontWeight: 700 }}>{profile.name}</h2>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.6)" }}>
            {(profile.specialties ?? []).join(", ") || "No specialties set"} · {profile.country ?? "—"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-semibold"
            style={{ background: verified ? "#16A34A20" : "#FEF3C720", color: verified ? "#4ADE80" : "#FBBF24" }}>
            {verified ? <CheckCircle2 size={12} /> : <Clock size={12} />}
            {verified ? "Verified Provider" : "Verification Pending"}
          </span>
          <NotificationsBell userId={user?.id ?? "anonymous"} events={notificationEvents} />
        </div>
      </div>

      {/* ── 3.2 Summary metrics ── */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "New Requests",     val: metrics?.newRequests ?? 0,                     color: "#0E7490" },
          { label: "Active Projects",  val: metrics?.activeProjects ?? 0,                  color: "#C9A84C" },
          { label: "Acceptance Rate",  val: `${metrics?.proposalAcceptanceRate ?? 0}%`,    color: "#7C3AED" },
          { label: "Total Earned",     val: `$${(metrics?.totalEarned ?? 0).toLocaleString()}`, color: "#16A34A" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      {/* ── Tabs ── */}
      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="flex overflow-x-auto border-b" style={{ borderColor: "#E8EAED" }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-4 py-3.5 min-h-11 text-xs font-semibold whitespace-nowrap border-b-2 transition-all"
                style={{
                  borderBottomColor: active ? "#C9A84C" : "transparent",
                  color:             active ? "#0C1B33" : "#9CA3AF",
                  background:        active ? "#FFFDF5" : "transparent",
                }}>
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-5">
              <p className="text-sm" style={{ color: "#6B7280" }}>
                Here's a snapshot of where your requests, proposals, and projects currently stand in the pipeline.
              </p>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Awaiting Your Proposal</p>
                  {requestsLoading ? (
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>Loading…</p>
                  ) : (requests ?? []).length === 0 ? (
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>No new requests right now.</p>
                  ) : (
                    (requests ?? []).slice(0, 4).map((r: any) => (
                      <div key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                        <span className="min-w-0 break-words" style={{ color: "#0C1B33", fontWeight: 500 }}>{r.applicantName}</span>
                        <span className="text-xs" style={{ color: "#9CA3AF" }}>{r.specialty}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Active Pipeline</p>
                  {projectsLoading ? (
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>Loading…</p>
                  ) : (projects ?? []).length === 0 ? (
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>No active projects yet.</p>
                  ) : (
                    (projects ?? []).slice(0, 4).map((p: any) => {
                      const ss = PROJECT_STAGE_STYLE[p.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                      return (
                        <div key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                          <span className="min-w-0 break-words" style={{ color: "#0C1B33", fontWeight: 500 }}>{p.applicantName ?? "Pending match"}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: ss.bg, color: ss.text }}>
                            {PROJECT_STAGE_LABEL[p.status] ?? p.status}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              <SupportBlock />
            </div>
          )}

          {/* NEW REQUESTS */}
          {tab === "requests" && (
            <div className="space-y-4">
              {declineError && (
                <div role="alert" className="p-3 rounded-lg text-sm flex items-start justify-between gap-3" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
                  <span>{declineError}</span>
                  <button onClick={() => setDeclineError(null)} aria-label="Dismiss" className="text-xs font-semibold">Dismiss</button>
                </div>
              )}
              {requestsLoading ? (
                <p className="text-sm text-center py-8" style={{ color: "#9CA3AF" }}>Loading requests…</p>
              ) : visibleRequests.length === 0 ? (
                <div className="p-5 sm:p-8 text-center text-sm rounded-2xl border" style={{ color: "#9CA3AF", borderColor: "#E8EAED" }}>
                  No new requests routed to you at this time.
                </div>
              ) : (
                visibleRequests.map((r: any) => (
                  <div key={r.id} className="rounded-xl border p-5" style={{ borderColor: "#E8EAED" }}>
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div className="min-w-0">
                        <p className="font-bold break-words" style={{ color: "#0C1B33" }}>{r.applicantName}</p>
                        <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>
                          {r.specialty} · {r.country} · Submitted {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : "—"}
                        </p>
                        {r.caseDescription && (
                          <p className="text-sm mt-2 max-w-lg" style={{ color: "#6B7280" }}>{r.caseDescription}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                        <button onClick={() => { setDeclineError(null); setDeclineTarget(r); }}
                          className="flex items-center gap-1.5 px-4 py-2 min-h-10 lg:min-h-0 rounded-lg text-xs font-semibold border"
                          style={{ borderColor: "#E8EAED", color: "#6B7280", background: "white" }}>
                          <XCircle size={12} /> Not interested
                        </button>
                        <button onClick={() => setProposalTarget(r)}
                          className="flex items-center gap-1.5 px-4 py-2 min-h-10 lg:min-h-0 rounded-lg text-xs font-semibold"
                          style={{ background: "#0C1B33", color: "white" }}>
                          <Send size={12} /> Submit Proposal
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t" style={{ borderColor: "#F3F4F6" }}>
                      <RequestTimeline item={requestToItem(r)} />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ACTIVE PROJECTS */}
          {tab === "projects" && (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#E8EAED" }}>
              {projectsLoading ? (
                <p className="text-sm text-center py-8" style={{ color: "#9CA3AF" }}>Loading projects…</p>
              ) : (projects ?? []).length === 0 ? (
                <div className="p-5 sm:p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No active projects yet.</div>
              ) : (
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr style={{ background: "#F8F9FB" }}>
                      {["Applicant", "Stage", "Proposed Dates", "Value", "Start Date", ""].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(projects ?? []).map((p: any) => {
                      const ss = PROJECT_STAGE_STYLE[p.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                      const item = projectToItem(p, "project");
                      const tlOpen = openTimelines.has(item.key);
                      return (
                        <Fragment key={p.id}>
                        <tr className="border-t" style={{ borderColor: "#F3F4F6" }}>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>
                            {p.applicantName ?? "Pending match"}
                            <div><TimelineToggle open={tlOpen} onToggle={() => toggleTimeline(item.key)} controlsId={`tl-${item.key}`} /></div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: ss.bg, color: ss.text }}>
                              {PROJECT_STAGE_LABEL[p.status] ?? p.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{p.proposedDates ?? "—"}</td>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>${(p.value ?? 0).toLocaleString()}</td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{p.startDate ?? "TBD"}</td>
                          <td className="px-4 py-3.5 text-right">
                            {p.status === "awaiting_admin" && p.proposalId && (
                              <button onClick={() => setEditTarget(p)} disabled={withdrawing === p.proposalId}
                                className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg mr-2"
                                style={{ background: "#F3F4F6", color: "#0C1B33" }}>
                                Edit proposal
                              </button>
                            )}
                            {p.status === "awaiting_admin" && p.proposalId && (
                              <button onClick={() => { setWithdrawError(null); setWithdrawTarget(p.proposalId); }} disabled={withdrawing === p.proposalId}
                                className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg"
                                style={{ background: "#FEF2F2", color: "#DC2626" }}>
                                {withdrawing === p.proposalId ? "Withdrawing…" : "Withdraw"}
                              </button>
                            )}
                          </td>
                        </tr>
                        {tlOpen && (
                          <tr style={{ background: "#F8F9FB" }}>
                            <td colSpan={6} className="px-4 py-3"><TimelineSteps item={item} id={`tl-${item.key}`} /></td>
                          </tr>
                        )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* HISTORY */}
          {tab === "history" && (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#E8EAED" }}>
              {historyLoading ? (
                <p className="text-sm text-center py-8" style={{ color: "#9CA3AF" }}>Loading history…</p>
              ) : (history ?? []).length === 0 ? (
                <div className="p-5 sm:p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No completed or closed requests yet.</div>
              ) : (
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr style={{ background: "#F8F9FB" }}>
                      {["Applicant", "Outcome", "Reason", "Value", "Date"].map((h) => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(history ?? []).map((h: any) => {
                      const os = OUTCOME_STYLES[h.outcome] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                      const item = projectToItem(h, "history");
                      const tlOpen = openTimelines.has(item.key);
                      return (
                        <Fragment key={h.id}>
                        <tr className="border-t" style={{ borderColor: "#F3F4F6" }}>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>
                            {h.applicantName ?? "—"}
                            <div><TimelineToggle open={tlOpen} onToggle={() => toggleTimeline(item.key)} controlsId={`tl-${item.key}`} /></div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold w-fit" style={{ background: os.bg, color: os.text }}>
                              {h.outcome === "Completed" ? <CheckCircle2 size={11} /> : <XCircle size={11} />} {h.outcome}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{h.reason ?? "—"}</td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{h.value ? `$${h.value.toLocaleString()}` : "—"}</td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{h.date ? new Date(h.date).toLocaleDateString() : "—"}</td>
                        </tr>
                        {tlOpen && (
                          <tr style={{ background: "#F8F9FB" }}>
                            <td colSpan={5} className="px-4 py-3"><TimelineSteps item={item} id={`tl-${item.key}`} /></td>
                          </tr>
                        )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* EARNINGS */}
          {tab === "earnings" && (
            <div className="space-y-5">
              {earningsError && (
                <div role="alert" className="p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
                  Could not load earnings. Please try again.
                </div>
              )}
              <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
                <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                  <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>
                    Earnings — {RANGES.find((x) => x.id === earningsRange)?.label}
                  </p>
                  <div className="flex items-center gap-2">
                    <label htmlFor="earnings-range" className="sr-only">Range</label>
                    <select id="earnings-range" value={earningsRange} onChange={(e) => setEarningsRange(e.target.value)}
                      className="text-xs border rounded-lg px-3 py-2 bg-white outline-none" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
                      {RANGES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                    </select>
                    <button onClick={exportEarningsCsv} disabled={earningsLoading || (earnings ?? []).length === 0}
                      className="text-xs font-semibold px-3 py-2 rounded-lg border disabled:opacity-50" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
                      Export CSV
                    </button>
                  </div>
                </div>
                {earningsLoading ? (
                  <p className="text-xs text-center py-8" style={{ color: "#9CA3AF" }}>Loading…</p>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={earnings ?? []} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9CA3AF" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#9CA3AF" }} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E8EAED" }} />
                      <Bar dataKey="earnings" name="Earnings" fill="#C9A84C" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
              {!earningsLoading && (earnings ?? []).some((e: any) => e.payoutStatus !== undefined) && (
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr style={{ background: "#F8F9FB" }}>
                        {["Month", "Earned", "Paid", "Pending", "Payout status"].map((h) => (
                          <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(earnings ?? []).map((e: any) => {
                        const ps = e.payoutStatus ? PAYOUT_STYLE[e.payoutStatus] : null;
                        return (
                          <tr key={e.key ?? e.month} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                            <td className="px-4 py-3 font-semibold" style={{ color: "#0C1B33" }}>{e.key ?? e.month}</td>
                            <td className="px-4 py-3" style={{ color: "#0C1B33" }}>${(e.earnings ?? 0).toLocaleString()}</td>
                            <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>${(e.paid ?? 0).toLocaleString()}</td>
                            <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>${(e.pending ?? 0).toLocaleString()}</td>
                            <td className="px-4 py-3">
                              {ps
                                ? <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: ps.bg, color: ps.text }}>{ps.label}</span>
                                : <span className="text-xs" style={{ color: "#9CA3AF" }}>—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PROFILE STATUS */}
          {tab === "profile" && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Verification & Onboarding Checklist</p>
                {[
                  { key: "credentials",    label: "Credentials submitted" },
                  { key: "facility",       label: "Facility approval" },
                  { key: "payout_details", label: "Payout details on file" },
                ].map((item) => {
                  const done = !!profile.profileCompletion?.[item.key];
                  return (
                    <div key={item.key} className="flex items-center gap-3 py-2.5 border-b" style={{ borderColor: "#F3F4F6" }}>
                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: done ? "#16A34A15" : "#FEF3C7" }}>
                        {done
                          ? <CheckCircle2 size={13} style={{ color: "#16A34A" }} />
                          : <Clock size={13} style={{ color: "#D97706" }} />}
                      </div>
                      <span className="text-sm flex-1" style={{ color: done ? "#374151" : "#9CA3AF" }}>{item.label}</span>
                      <span className="text-xs font-semibold" style={{ color: done ? "#16A34A" : "#D97706" }}>
                        {done ? "Complete" : "Incomplete"}
                      </span>
                    </div>
                  );
                })}
                <div className="flex items-center gap-3 py-2.5">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: verified ? "#16A34A15" : "#FEF3C7" }}>
                    {verified
                      ? <CheckCircle2 size={13} style={{ color: "#16A34A" }} />
                      : <Clock size={13} style={{ color: "#D97706" }} />}
                  </div>
                  <span className="text-sm flex-1" style={{ color: verified ? "#374151" : "#9CA3AF" }}>Admin verification</span>
                  <span className="text-xs font-semibold" style={{ color: verified ? "#16A34A" : "#D97706" }}>
                    {verified ? "Verified" : "Pending"}
                  </span>
                </div>
              </div>

              <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
                  <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>Your change requests</p>
                  <button onClick={() => { setChangeNotice(null); setChangeOpen(true); }} disabled={hasPendingChange || !!changeData?.notInstalled}
                    className="text-xs font-semibold px-4 py-2 min-h-10 lg:min-h-0 rounded-lg disabled:opacity-50"
                    style={{ background: "#0C1B33", color: "white" }}>
                    Request a change
                  </button>
                </div>
                {changeNotice && (
                  <div role="status" className="mb-3 p-3 rounded-lg text-sm" style={{ background: "#16A34A15", color: "#16A34A" }}>{changeNotice}</div>
                )}
                {changeData?.notInstalled && (
                  <div role="status" className="mb-3 p-3 rounded-lg text-sm" style={{ background: "#FEF3C7", color: "#92400E", border: "1px solid #FDE68A" }}>{MIGRATION_MSG}</div>
                )}
                {hasPendingChange && (
                  <p className="text-xs mb-3" style={{ color: "#9CA3AF" }}>You have a request awaiting review. You can submit another once it is decided.</p>
                )}
                {changeRequests.length === 0 ? (
                  <p className="text-xs" style={{ color: "#9CA3AF" }}>No change requests yet.</p>
                ) : changeRequests.map((c) => {
                  const cs = CR_STATUS_STYLE[c.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  return (
                    <div key={c.id} className="py-3 border-t first:border-t-0" style={{ borderColor: "#F3F4F6" }}>
                      <div className="flex items-center justify-between gap-3 mb-1.5">
                        <span className="text-xs" style={{ color: "#9CA3AF" }}>
                          {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "—"}
                          {c.decidedAt ? ` · decided ${new Date(c.decidedAt).toLocaleDateString()}` : ""}
                        </span>
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold capitalize" style={{ background: cs.bg, color: cs.text }}>{c.status}</span>
                      </div>
                      <ul className="text-xs space-y-0.5" style={{ color: "#374151" }}>
                        {Object.entries(c.changes ?? {}).map(([k, v]) => (
                          <li key={k} className="break-words"><span style={{ color: "#9CA3AF" }}>{CR_LABELS[k] ?? k}:</span> {fmtChange(v)}</li>
                        ))}
                      </ul>
                      {c.adminNotes && <p className="text-xs mt-1.5" style={{ color: "#6B7280" }}>Admin note: {c.adminNotes}</p>}
                    </div>
                  );
                })}
              </div>
              <SupportBlock />
            </div>
          )}
        </div>
      </div>

      {/* Support block visible on all non-overview/profile tabs too */}
      {tab !== "overview" && tab !== "profile" && <SupportBlock />}

      <AppModal
        open={!!withdrawTarget}
        onClose={closeWithdraw}
        title="Withdraw this proposal?"
        description="You can submit a new one afterwards."
        busy={!!withdrawing}
        size="sm"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button onClick={closeWithdraw} disabled={!!withdrawing} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>
              Cancel
            </button>
            <button onClick={confirmWithdraw} disabled={!!withdrawing}
              className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold"
              style={{ background: "#DC2626", color: "white" }}>
              {withdrawing ? "Withdrawing…" : "Withdraw"}
            </button>
          </div>
        }>
        {withdrawError && (
          <div role="alert" className="p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
            {withdrawError}
          </div>
        )}
      </AppModal>

      <ReasonDialog
        open={!!declineTarget}
        onClose={() => setDeclineTarget(null)}
        title="Not interested in this request?"
        message="It will be removed from your new requests. A short reason helps us route better matches."
        label="Reason" placeholder="e.g. Fully booked for those dates" maxLength={1000}
        confirmLabel="Decline request" destructive
        onConfirm={declineRequest}
      />

      {changeOpen && (
        <ChangeRequestModal
          profile={profile}
          onClose={() => setChangeOpen(false)}
          onSubmitted={() => { setChangeOpen(false); setChangeNotice("Request submitted. We will review it shortly."); refetchChanges(); }}
        />
      )}

      {editTarget && (
        <ProposalModal
          request={{ id: editTarget.id, applicantName: editTarget.applicantName }}
          proposal={{ id: editTarget.proposalId, pricing: editTarget.pricing ?? editTarget.value, proposedDates: editTarget.proposedDates, terms: editTarget.terms, notes: editTarget.notes }}
          userId={user?.id ?? "anonymous"}
          onClose={() => setEditTarget(null)}
          onSubmitted={() => { setEditTarget(null); refetchProjects(); }}
        />
      )}

      {proposalTarget && (
        <ProposalModal
          request={proposalTarget}
          userId={user?.id ?? "anonymous"}
          onClose={() => setProposalTarget(null)}
          onSubmitted={() => { setProposalTarget(null); refetchRequests(); }}
        />
      )}
    </div>
  );
}