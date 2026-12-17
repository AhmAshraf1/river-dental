import { useState } from "react";
import { AlertTriangle, Clock, CheckCircle2, DollarSign } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";

export default function AdminRefunds() {
  const [processing, setProcessing] = useState<string | null>(null);
  const { data: refunds, loading, refetch } = useApi<any[]>("/refunds");

  const [decideError, setDecideError] = useState<string | null>(null);

  const decide = async (id: string, decision: "full" | "partial" | "none", refundAmount?: number) => {
    const what = decision === "full" ? `a FULL refund of ${refundAmount ?? ""}` : decision === "partial" ? `a PARTIAL refund of ${refundAmount ?? ""}` : "NO refund";
    if (!window.confirm(`Confirm: issue ${what}? This decision is recorded and the dentist is notified.`)) return;
    setDecideError(null);
    setProcessing(id);
    const res = await apiCall("PUT", `/refunds/${id}/decide`, { decision, refund_amount: refundAmount });
    if (res.ok) refetch(); else setDecideError(res.error ?? "Could not record the decision.");
    setProcessing(null);
  };

  // Pending decisions whose 7-day window has passed (alert only; decisions stay manual)
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const overdue = (refunds ?? []).filter((r) =>
    r.status === "decision_pending" && r.decisionDeadline && new Date(r.decisionDeadline) < today
  );

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading refunds…</div>;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Refund Trigger System</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Manage refund decisions when case minimums are not met.</p>
      </div>

      {decideError && <div role="alert" className="px-4 py-3 rounded-xl mb-5 text-sm" style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>{decideError}</div>}

      {overdue.length > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-xl mb-5 text-sm" style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#B42318" }}>
          <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
          <p><strong>{overdue.length} refund decision{overdue.length === 1 ? " is" : "s are"} past the 7-day deadline.</strong> Please decide below.</p>
        </div>
      )}

      {/* Process overview */}
      <div className="bg-white rounded-2xl border p-5 mb-6" style={{ borderColor: "#E8EAED" }}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Process Overview</p>
        <div className="flex flex-wrap gap-4">
          {[
            { step: "1", label: "Case Count Submitted",  desc: "Instructor submits case log",             color: "#0E7490" },
            { step: "2", label: "Admin Reviews",          desc: "Case minimum vs actual compared",         color: "#C9A84C" },
            { step: "3", label: "Flag Triggered",         desc: "7-day decision window begins",            color: "#D97706" },
            { step: "4", label: "Decision Made",          desc: "Full, partial, or no refund",             color: "#7C3AED" },
            { step: "5", label: "Payout Issued",          desc: "Processed within 14 days if applicable",  color: "#16A34A" },
          ].map((s) => (
            <div key={s.step} className="flex items-start gap-2.5 flex-1 min-w-40">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{ background: s.color, color: "white" }}>{s.step}</div>
              <div>
                <p className="text-xs font-semibold" style={{ color: "#0C1B33" }}>{s.label}</p>
                <p className="text-xs" style={{ color: "#9CA3AF" }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {(refunds ?? []).length === 0 && (
        <div className="p-8 text-center text-sm rounded-2xl border" style={{ color: "#9CA3AF", borderColor: "#E8EAED" }}>
          No refund flags at this time.
        </div>
      )}

      <div className="space-y-5">
        {(refunds ?? []).map((r: any) => {
          const isResolved = r.status !== "decision_pending";
          const pctShort   = r.expectedCases > 0
            ? Math.round(((r.expectedCases - r.actualCases) / r.expectedCases) * 100)
            : 0;
          const suggested  = Math.round((r.paidAmount ?? 0) * (pctShort / 100));
          const busy        = processing === r.id;

          return (
            <div key={r.id} className="bg-white rounded-2xl border overflow-hidden"
              style={{ borderColor: isResolved ? "#BBF7D0" : "#FECACA" }}>
              {/* Header */}
              <div className="px-4 sm:px-6 py-4 flex flex-wrap items-start justify-between gap-2"
                style={{ background: isResolved ? "#F0FDF4" : "#FEF2F2" }}>
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center"
                    style={{ background: isResolved ? "#16A34A20" : "#DC262620" }}>
                    {isResolved
                      ? <CheckCircle2 size={18} style={{ color: "#16A34A" }} />
                      : <AlertTriangle size={18} style={{ color: "#DC2626" }} />}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold break-words" style={{ color: "#0C1B33" }}>{r.dentist}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{r.program}</p>
                  </div>
                </div>
                <span className="text-xs px-3 py-1 rounded-full font-semibold"
                  style={{
                    background: isResolved ? "#16A34A15" : "#DC262615",
                    color:      isResolved ? "#16A34A"   : "#DC2626",
                  }}>
                  {r.status?.replace(/_/g, " ")}
                </span>
              </div>

              {/* Body */}
              <div className="px-4 sm:px-6 py-5">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 mb-5">
                  {[
                    { label: "Amount Paid",      val: `$${(r.paidAmount ?? 0).toLocaleString()}`, color: "#0C1B33" },
                    { label: "Expected Cases",   val: r.expectedCases,                            color: "#0C1B33" },
                    { label: "Actual Cases",     val: r.actualCases, color: r.actualCases < r.expectedCases ? "#DC2626" : "#16A34A" },
                    { label: "Shortfall",        val: `${r.expectedCases - r.actualCases} cases (${pctShort}%)`, color: "#D97706" },
                    { label: "Suggested Refund", val: `$${suggested.toLocaleString()} (${pctShort}%)`, color: "#7C3AED" },
                    { label: "Flagged Date",     val: r.flagDate,    color: "#9CA3AF" },
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-xl border text-center" style={{ background: "#F8F9FB", borderColor: "#F3F4F6" }}>
                      <p className="text-xs mb-1" style={{ color: "#9CA3AF" }}>{s.label}</p>
                      <p className="text-sm font-bold" style={{ color: s.color }}>{s.val}</p>
                    </div>
                  ))}
                </div>

                {!isResolved && (
                  <div className="grid sm:grid-cols-2 gap-3 mb-5">
                    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#FEF3C7" }}>
                      <Clock size={16} style={{ color: "#D97706" }} />
                      <div>
                        <p className="text-xs font-semibold" style={{ color: "#92400E" }}>Decision Deadline</p>
                        <p className="text-sm font-bold" style={{ color: "#D97706" }}>{r.decisionDeadline}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "#FEF3C7" }}>
                      <DollarSign size={16} style={{ color: "#D97706" }} />
                      <div>
                        <p className="text-xs font-semibold" style={{ color: "#92400E" }}>Payout Deadline</p>
                        <p className="text-sm font-bold" style={{ color: "#D97706" }}>{r.payoutDeadline}</p>
                      </div>
                    </div>
                  </div>
                )}

                {r.notes && (
                  <div className="p-3 rounded-xl text-xs mb-4" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                    <strong style={{ color: "#374151" }}>Notes: </strong>{r.notes}
                  </div>
                )}

                {!isResolved && (
                  <div className="flex flex-wrap gap-2">
                    <button disabled={busy} onClick={() => decide(r.id, "full", r.paidAmount)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold"
                      style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
                      {busy ? "…" : `Full Refund ($${(r.paidAmount ?? 0).toLocaleString()})`}
                    </button>
                    <button disabled={busy} onClick={() => decide(r.id, "partial", suggested)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold"
                      style={{ background: "#FEF3C7", color: "#D97706", border: "1px solid #FDE68A" }}>
                      {busy ? "…" : `Partial Refund ($${suggested.toLocaleString()})`}
                    </button>
                    <button disabled={busy} onClick={() => decide(r.id, "none")}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold"
                      style={{ background: "#F3F4F6", color: "#6B7280", border: "1px solid #E8EAED" }}>
                      {busy ? "…" : "No Refund — Approve Exception"}
                    </button>
                  </div>
                )}

                {isResolved && (
                  <div className="flex items-center gap-2 text-sm" style={{ color: "#16A34A" }}>
                    <CheckCircle2 size={14} /> {r.resolution ?? "Resolved"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}