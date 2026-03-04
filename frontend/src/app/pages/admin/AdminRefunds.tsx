import { useState } from "react";
import { AlertTriangle, Clock, CheckCircle2, DollarSign } from "lucide-react";
import { REFUND_FLAGS } from "../../data/mockData";

export default function AdminRefunds() {
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [decisions, setDecisions] = useState<Record<string, string>>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);

  const handleDecision = (id: string, decision: string, resolution: string) => {
    setDecisions((p) => ({ ...p, [id]: decision }));
    setResolutions((p) => ({ ...p, [id]: resolution }));
    setSavedIds((p) => [...p, id]);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Refund Trigger System</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>
          Manage refund decisions when case minimums are not met. 7-day decision timer. 14-day payout tracker.
        </p>
      </div>

      {/* How It Works */}
      <div className="bg-white rounded-2xl border p-5 mb-6" style={{ borderColor: "#E8EAED" }}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Process Overview</p>
        <div className="flex flex-wrap gap-4">
          {[
            { step: "1", label: "Case Count Submitted", desc: "Instructor submits case log via Clinic Portal", color: "#0E7490" },
            { step: "2", label: "Admin Reviews", desc: "Case minimum vs actual compared", color: "#C9A84C" },
            { step: "3", label: "Flag Triggered", desc: "If under minimum: 7-day decision window begins", color: "#D97706" },
            { step: "4", label: "Decision Made", desc: "Full refund, partial refund, or no refund", color: "#7C3AED" },
            { step: "5", label: "Payout Issued", desc: "If applicable: processed within 14 days", color: "#16A34A" },
          ].map((s) => (
            <div key={s.step} className="flex items-start gap-2.5 flex-1 min-w-40">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: s.color, color: "white" }}>
                {s.step}
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: "#0C1B33" }}>{s.label}</p>
                <p className="text-xs" style={{ color: "#9CA3AF" }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Refund Flag Cards */}
      <div className="space-y-5">
        {REFUND_FLAGS.map((r) => {
          const isSaved = savedIds.includes(r.id);
          const isResolved = r.status === "Resolved — Partial Refund" || isSaved;
          const decision = decisions[r.id];
          const resolution = resolutions[r.id];

          const pctShort = Math.round(((r.expectedCases - r.actualCases) / r.expectedCases) * 100);
          const suggestedRefund = Math.round(r.paidAmount * (pctShort / 100));

          return (
            <div
              key={r.id}
              className="bg-white rounded-2xl border overflow-hidden"
              style={{ borderColor: isResolved ? "#BBF7D0" : "#FECACA" }}
            >
              {/* Header */}
              <div
                className="px-6 py-4 flex items-start justify-between"
                style={{ background: isResolved ? "#F0FDF4" : "#FEF2F2" }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: isResolved ? "#16A34A20" : "#DC262620" }}>
                    {isResolved
                      ? <CheckCircle2 size={18} style={{ color: "#16A34A" }} />
                      : <AlertTriangle size={18} style={{ color: "#DC2626" }} />
                    }
                  </div>
                  <div>
                    <p className="font-bold" style={{ color: "#0C1B33" }}>{r.dentist}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{r.program}</p>
                  </div>
                </div>
                <span
                  className="text-xs px-3 py-1 rounded-full font-semibold"
                  style={{
                    background: isResolved ? "#16A34A15" : "#DC262615",
                    color: isResolved ? "#16A34A" : "#DC2626",
                  }}
                >
                  {isSaved ? (decision === "full" ? "Full Refund Approved" : decision === "partial" ? "Partial Refund Approved" : "No Refund — Resolved") : r.status}
                </span>
              </div>

              {/* Body */}
              <div className="px-6 py-5">
                <div className="grid md:grid-cols-3 gap-4 mb-5">
                  {[
                    { label: "Amount Paid", val: `$${r.paidAmount.toLocaleString()}`, color: "#0C1B33" },
                    { label: "Expected Cases", val: r.expectedCases, color: "#0C1B33" },
                    { label: "Actual Cases", val: r.actualCases, color: r.actualCases < r.expectedCases ? "#DC2626" : "#16A34A" },
                    { label: "Shortfall", val: `${r.expectedCases - r.actualCases} cases (${pctShort}%)`, color: "#D97706" },
                    { label: "Suggested Refund", val: `$${suggestedRefund.toLocaleString()} (${pctShort}%)`, color: "#7C3AED" },
                    { label: "Flagged Date", val: r.flagDate, color: "#9CA3AF" },
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-xl border text-center" style={{ background: "#F8F9FB", borderColor: "#F3F4F6" }}>
                      <p className="text-xs mb-1" style={{ color: "#9CA3AF" }}>{s.label}</p>
                      <p className="text-sm font-bold" style={{ color: s.color }}>{s.val}</p>
                    </div>
                  ))}
                </div>

                {/* Timers */}
                {!isResolved && (
                  <div className="grid md:grid-cols-2 gap-3 mb-5">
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
                        <p className="text-xs font-semibold" style={{ color: "#92400E" }}>Payout Deadline (if approved)</p>
                        <p className="text-sm font-bold" style={{ color: "#D97706" }}>{r.payoutDeadline}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="p-3 rounded-xl text-xs mb-4" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                  <strong style={{ color: "#374151" }}>Notes: </strong>{r.notes}
                </div>

                {/* Actions */}
                {!isResolved && !isSaved && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Make Decision</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleDecision(r.id, "full", `Full refund issued ($${r.paidAmount.toLocaleString()})`)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
                        style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}
                      >
                        Full Refund (${r.paidAmount.toLocaleString()})
                      </button>
                      <button
                        onClick={() => handleDecision(r.id, "partial", `Partial refund issued ($${suggestedRefund.toLocaleString()})`)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
                        style={{ background: "#FEF3C7", color: "#D97706", border: "1px solid #FDE68A" }}
                      >
                        Partial Refund (${suggestedRefund.toLocaleString()})
                      </button>
                      <button
                        onClick={() => handleDecision(r.id, "none", "No refund — extenuating circumstances approved")}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
                        style={{ background: "#F3F4F6", color: "#6B7280", border: "1px solid #E8EAED" }}
                      >
                        No Refund — Approve Exception
                      </button>
                    </div>
                  </div>
                )}

                {(isSaved || isResolved) && (
                  <div className="flex items-center gap-2 text-sm" style={{ color: "#16A34A" }}>
                    <CheckCircle2 size={14} />
                    {isSaved ? resolution : r.resolution}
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
