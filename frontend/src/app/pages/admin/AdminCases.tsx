import { useState } from "react";
import { CheckCircle2, Clock, AlertTriangle, Eye } from "lucide-react";
import { CASES } from "../../data/mockData";

const STATUS_STYLES: Record<string, { bg: string; text: string; icon: React.ElementType }> = {
  "Admin Confirmed": { bg: "#16A34A15", text: "#16A34A", icon: CheckCircle2 },
  "Awaiting Submission": { bg: "#FEF3C7", text: "#D97706", icon: Clock },
  "Refund Flagged": { bg: "#FEF2F2", text: "#DC2626", icon: AlertTriangle },
  "Instructor Submitted": { bg: "#EFF6FF", text: "#2563EB", icon: Eye },
};

export default function AdminCases() {
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const selectedCase = CASES.find((c) => c.id === selected);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Case Tracking</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>
          Review instructor-submitted case logs and confirm or flag for refund review.
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Case Records", val: CASES.length, color: "#0C1B33" },
          { label: "Admin Confirmed", val: CASES.filter((c) => c.status === "Admin Confirmed").length, color: "#16A34A" },
          { label: "Awaiting Submission", val: CASES.filter((c) => c.status === "Awaiting Submission").length, color: "#D97706" },
          { label: "Refund Flagged", val: CASES.filter((c) => c.refundFlag).length, color: "#DC2626" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-5">
        {/* Cases Table */}
        <div className="flex-1 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Dentist", "Program", "Location", "Expected", "Actual", "Instructor", "Status"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CASES.map((c) => {
                  const ss = STATUS_STYLES[c.status] ?? { bg: "#F3F4F6", text: "#9CA3AF", icon: Eye };
                  const Icon = ss.icon;
                  const isUnder = c.actualCases !== null && c.actualCases < c.expectedCases;
                  const isSelected = selected === c.id;

                  return (
                    <tr
                      key={c.id}
                      className="border-t cursor-pointer transition-colors"
                      style={{ borderColor: "#F3F4F6", background: isSelected ? "#FFFDF5" : "white" }}
                      onClick={() => setSelected(isSelected ? null : c.id)}
                    >
                      <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{c.dentist}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.program}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.destination}</td>
                      <td className="px-4 py-3.5 text-center font-semibold" style={{ color: "#0C1B33" }}>{c.expectedCases}</td>
                      <td className="px-4 py-3.5 text-center font-bold" style={{ color: c.actualCases === null ? "#9CA3AF" : isUnder ? "#DC2626" : "#16A34A" }}>
                        {c.actualCases ?? "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.instructor}</td>
                      <td className="px-4 py-3.5">
                        <span className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-semibold w-fit" style={{ background: ss.bg, color: ss.text }}>
                          <Icon size={11} />
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Panel */}
        {selectedCase && (
          <div className="w-72 flex-shrink-0 bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Case Detail</p>
            <p className="text-sm font-bold mb-0.5" style={{ color: "#0C1B33" }}>{selectedCase.dentist}</p>
            <p className="text-xs mb-4" style={{ color: "#9CA3AF" }}>{selectedCase.program}</p>

            {[
              { label: "Destination", val: selectedCase.destination },
              { label: "Instructor", val: selectedCase.instructor },
              { label: "Expected Cases", val: selectedCase.expectedCases },
              { label: "Actual Cases", val: selectedCase.actualCases ?? "—" },
              { label: "Submitted", val: selectedCase.submittedDate ?? "Not yet" },
            ].map((r) => (
              <div key={r.label} className="flex justify-between py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                <span style={{ color: "#0C1B33", fontWeight: 500 }}>{String(r.val)}</span>
              </div>
            ))}

            {selectedCase.caseTypes.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold mb-2" style={{ color: "#9CA3AF" }}>Case Types</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCase.caseTypes.map((ct) => (
                    <span key={ct} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "#0E749015", color: "#0E7490" }}>{ct}</span>
                  ))}
                </div>
              </div>
            )}

            {selectedCase.notes && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                <p className="font-semibold mb-1" style={{ color: "#374151" }}>Notes</p>
                {selectedCase.notes}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              {selectedCase.status !== "Admin Confirmed" && selectedCase.actualCases !== null && !selectedCase.refundFlag && (
                <button
                  onClick={() => setConfirmingId(selectedCase.id)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full transition-all hover:opacity-90"
                  style={{ background: "#16A34A", color: "white" }}
                >
                  <CheckCircle2 size={12} /> Confirm Case Count
                </button>
              )}
              {confirmingId === selectedCase.id && (
                <div className="p-3 rounded-lg text-xs text-center" style={{ background: "#F0FDF4", color: "#166534" }}>
                  ✓ Case count confirmed!
                </div>
              )}
              {selectedCase.actualCases !== null && selectedCase.actualCases < selectedCase.expectedCases && !selectedCase.refundFlag && (
                <button className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full" style={{ background: "#FEF2F2", color: "#DC2626" }}>
                  <AlertTriangle size={12} /> Flag for Refund Review
                </button>
              )}
              {selectedCase.refundFlag && (
                <div className="p-3 rounded-xl text-xs" style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}>
                  <p className="font-semibold mb-1">⚠ Refund Flag Active</p>
                  <p style={{ color: "#EF4444" }}>Deadline: {selectedCase.refundDeadline}</p>
                  <p style={{ color: "#EF4444" }}>Payout by: {selectedCase.payoutDeadline}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
