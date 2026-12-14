import { useState, useEffect } from "react";
import { useLocation } from "react-router";
import {
  Inbox, Briefcase, History as HistoryIcon, TrendingUp, ShieldCheck,
  CheckCircle2, Clock, AlertCircle, Mail, Send, XCircle,
} from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

const SUPPORT_EMAIL = "team@riverdental.com";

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
    <div className="rounded-2xl border p-5 flex items-center justify-between gap-4 flex-wrap"
      style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#B4530915" }}>
          <Mail size={16} style={{ color: "#B45309" }} />
        </div>
        <div>
          <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Need help with a request or proposal?</p>
          <p className="text-xs" style={{ color: "#9CA3AF" }}>Our provider success team responds within 24 hours.</p>
        </div>
      </div>
      <a href={`mailto:${SUPPORT_EMAIL}`}
        className="flex items-center gap-2 text-sm px-4 py-2 rounded-lg font-semibold flex-shrink-0"
        style={{ background: "#0C1B33", color: "white" }}>
        <Mail size={13} /> {SUPPORT_EMAIL}
      </a>
    </div>
  );
}

// ── Submit proposal modal ───────────────────────────────────────────
function ProposalModal({ request, onClose, onSubmitted }: { request: any; onClose: () => void; onSubmitted: () => void }) {
  const [pricing, setPricing]           = useState("");
  const [proposedDates, setProposedDates] = useState("");
  const [terms, setTerms]               = useState("");
  const [notes, setNotes]               = useState("");
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState<string | null>(null);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!pricing || !(Number(pricing) > 0) || Number(pricing) > 1_000_000) { setError("Enter a valid price (up to 1,000,000)."); return; }
    if (!proposedDates.trim())            { setError("Proposed dates are required."); return; }
    if (!terms.trim())                    { setError("Terms are required."); return; }

    setSubmitting(true);
    setError(null);
    const res = await apiCall("POST", `/provider/requests/${request.id}/proposals`, {
      pricing: Number(pricing),
      proposed_dates: proposedDates.trim(),
      terms: terms.trim(),
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) { setError(res.error ?? "Failed to submit proposal."); return; }
    onSubmitted();
  };

  const inputClass = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget && !(pricing || proposedDates || terms || notes) ) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Submit proposal" className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div style={{ height: 4, background: "linear-gradient(90deg, #B45309, #C9A84C)" }} />
        <div className="px-7 py-6">
          <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "#B45309" }}>Submit Proposal</p>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.15rem" }}>{request.applicantName}</h2>
          <p className="text-sm mb-5" style={{ color: "#9CA3AF" }}>{request.specialty} · {request.country}</p>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Pricing (USD) *</label>
              <input type="number" inputMode="decimal" step="0.01" min={1} max={1000000} className={inputClass} style={inputStyle}
                value={pricing} onChange={(e) => setPricing(e.target.value)} placeholder="e.g. 4200" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Proposed Dates *</label>
              <input maxLength={200} className={inputClass} style={inputStyle}
                value={proposedDates} onChange={(e) => setProposedDates(e.target.value)} placeholder="e.g. March 10–14, 2026" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Terms *</label>
              <textarea maxLength={2000} className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
                value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Deposit, cancellation terms, what's included..." />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Additional Notes</label>
              <textarea maxLength={2000} className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={2}
                value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional notes for admin review..." />
            </div>
          </div>

          {error && (
            <div role="alert" className="mt-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 mt-6 pt-5 border-t" style={{ borderColor: "#F3F4F6" }}>
            <button onClick={onClose} className="px-5 py-2 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold"
              style={{ background: submitting ? "#9CA3AF" : "#0C1B33", color: "white" }}>
              <Send size={13} /> {submitting ? "Submitting…" : "Submit Proposal"}
            </button>
          </div>
        </div>
      </div>
    </div>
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
  const { data: metrics,  loading: metricsLoading  } = useApi<any>("/provider/metrics");
  const { data: requests, loading: requestsLoading, refetch: refetchRequests } = useApi<any[]>("/provider/requests?status=new");
  const { data: projects, loading: projectsLoading, refetch: refetchProjects } = useApi<any[]>("/provider/projects?status=active");
  const { data: history,  loading: historyLoading  } = useApi<any[]>("/provider/history");
  const { data: earnings, loading: earningsLoading } = useApi<any[]>("/provider/earnings?range=6m");

  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const withdrawProposal = async (proposalId: string) => {
    if (!window.confirm("Withdraw this proposal? You can submit a new one afterwards.")) return;
    setWithdrawing(proposalId);
    const res = await apiCall("POST", `/provider/proposals/${proposalId}/withdraw`);
    setWithdrawing(null);
    if (res.ok) { refetchProjects(); refetchRequests(); }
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
      <div className="rounded-2xl p-6 flex items-start justify-between gap-4 flex-wrap"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#C9A84C" }}>Training Provider</p>
          <h2 className="text-white mb-1" style={{ fontSize: "1.3rem", fontWeight: 700 }}>{profile.name}</h2>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.6)" }}>
            {(profile.specialties ?? []).join(", ") || "No specialties set"} · {profile.country ?? "—"}
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full font-semibold flex-shrink-0"
          style={{ background: verified ? "#16A34A20" : "#FEF3C720", color: verified ? "#4ADE80" : "#FBBF24" }}>
          {verified ? <CheckCircle2 size={12} /> : <Clock size={12} />}
          {verified ? "Verified Provider" : "Verification Pending"}
        </span>
      </div>

      {/* ── 3.2 Summary metrics ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
                className="flex items-center gap-1.5 px-4 py-3.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all"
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
                      <div key={r.id} className="flex items-center justify-between py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                        <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.applicantName}</span>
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
                        <div key={p.id} className="flex items-center justify-between py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                          <span style={{ color: "#0C1B33", fontWeight: 500 }}>{p.applicantName ?? "Pending match"}</span>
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
              {requestsLoading ? (
                <p className="text-sm text-center py-8" style={{ color: "#9CA3AF" }}>Loading requests…</p>
              ) : (requests ?? []).length === 0 ? (
                <div className="p-8 text-center text-sm rounded-2xl border" style={{ color: "#9CA3AF", borderColor: "#E8EAED" }}>
                  No new requests routed to you at this time.
                </div>
              ) : (
                (requests ?? []).map((r: any) => (
                  <div key={r.id} className="rounded-xl border p-5" style={{ borderColor: "#E8EAED" }}>
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                      <div>
                        <p className="font-bold" style={{ color: "#0C1B33" }}>{r.applicantName}</p>
                        <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>
                          {r.specialty} · {r.country} · Submitted {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : "—"}
                        </p>
                        {r.caseDescription && (
                          <p className="text-sm mt-2 max-w-lg" style={{ color: "#6B7280" }}>{r.caseDescription}</p>
                        )}
                      </div>
                      <button onClick={() => setProposalTarget(r)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold flex-shrink-0"
                        style={{ background: "#0C1B33", color: "white" }}>
                        <Send size={12} /> Submit Proposal
                      </button>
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
                <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No active projects yet.</div>
              ) : (
                <table className="w-full text-sm">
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
                      return (
                        <tr key={p.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{p.applicantName ?? "Pending match"}</td>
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
                              <button onClick={() => withdrawProposal(p.proposalId)} disabled={withdrawing === p.proposalId}
                                className="text-xs font-semibold px-3 py-1.5 rounded-lg"
                                style={{ background: "#FEF2F2", color: "#DC2626" }}>
                                {withdrawing === p.proposalId ? "Withdrawing…" : "Withdraw"}
                              </button>
                            )}
                          </td>
                        </tr>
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
                <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No completed or closed requests yet.</div>
              ) : (
                <table className="w-full text-sm">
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
                      return (
                        <tr key={h.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{h.applicantName ?? "—"}</td>
                          <td className="px-4 py-3.5">
                            <span className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold w-fit" style={{ background: os.bg, color: os.text }}>
                              {h.outcome === "Completed" ? <CheckCircle2 size={11} /> : <XCircle size={11} />} {h.outcome}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{h.reason ?? "—"}</td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{h.value ? `$${h.value.toLocaleString()}` : "—"}</td>
                          <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{h.date ? new Date(h.date).toLocaleDateString() : "—"}</td>
                        </tr>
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
              <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
                <p className="text-sm font-semibold mb-4" style={{ color: "#0C1B33" }}>Earnings — Last 6 Months</p>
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
              <p className="text-xs" style={{ color: "#9CA3AF" }}>
                Detailed payout ledger and per-project breakdowns will be available on a dedicated payouts page in a future release.
              </p>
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
              <SupportBlock />
            </div>
          )}
        </div>
      </div>

      {/* Support block visible on all non-overview/profile tabs too */}
      {tab !== "overview" && tab !== "profile" && <SupportBlock />}

      {proposalTarget && (
        <ProposalModal
          request={proposalTarget}
          onClose={() => setProposalTarget(null)}
          onSubmitted={() => { setProposalTarget(null); refetchRequests(); }}
        />
      )}
    </div>
  );
}