import { useState } from "react";
import { CheckCircle2, Clock, AlertTriangle, DollarSign } from "lucide-react";
import { COMMISSIONS, REPS } from "../../data/mockData";

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  "Approved": { bg: "#16A34A15", text: "#16A34A" },
  "Pending": { bg: "#FEF3C7", text: "#D97706" },
  "Held — Refund Review": { bg: "#FEF2F2", text: "#DC2626" },
};

export default function AdminCommissions() {
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<"commissions" | "reps">("commissions");

  const getStatus = (c: typeof COMMISSIONS[0]) => statuses[c.id] ?? c.status;

  const totalPending = COMMISSIONS.filter((c) => (statuses[c.id] ?? c.status) === "Pending").reduce((s, c) => s + c.commissionAmount, 0);
  const totalApproved = COMMISSIONS.filter((c) => (statuses[c.id] ?? c.status) === "Approved").reduce((s, c) => s + c.commissionAmount, 0);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Commission Tracker</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>
          Track rep commissions manually. Assign status: Pending, Approved, or Held.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { label: "Total Commissions", val: `$${COMMISSIONS.reduce((s, c) => s + c.commissionAmount, 0).toLocaleString()}`, color: "#0C1B33" },
          { label: "Approved / Paid", val: `$${totalApproved.toLocaleString()}`, color: "#16A34A" },
          { label: "Pending Approval", val: `$${totalPending.toLocaleString()}`, color: "#D97706" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b mb-5" style={{ borderColor: "#E8EAED" }}>
        {(["commissions", "reps"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className="px-5 py-3 text-sm font-semibold border-b-2 transition-all capitalize"
            style={{
              borderBottomColor: activeTab === t ? "#C9A84C" : "transparent",
              color: activeTab === t ? "#0C1B33" : "#9CA3AF",
            }}
          >
            {t === "commissions" ? "Commission Records" : "Rep Summary"}
          </button>
        ))}
      </div>

      {activeTab === "commissions" && (
        <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Rep", "Code", "Dentist/DSO", "Program", "Sale", "Rate", "Commission", "Status", "Actions"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMMISSIONS.map((c) => {
                  const status = getStatus(c);
                  const ss = STATUS_STYLES[status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  return (
                    <tr key={c.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                      <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{c.rep}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded font-mono" style={{ background: "#F3F4F6", color: "#6B7280" }}>{c.repCode}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs max-w-32 truncate" style={{ color: "#6B7280" }}>{c.dentist}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.program}</td>
                      <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>${c.saleAmount.toLocaleString()}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.commissionPct}%</td>
                      <td className="px-4 py-3.5 font-bold" style={{ color: "#C9A84C" }}>${c.commissionAmount}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: ss.bg, color: ss.text }}>
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex gap-1">
                          {status === "Pending" && (
                            <button
                              onClick={() => setStatuses((p) => ({ ...p, [c.id]: "Approved" }))}
                              className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                              style={{ background: "#16A34A15", color: "#16A34A" }}
                            >
                              Approve
                            </button>
                          )}
                          {status === "Approved" && (
                            <button
                              onClick={() => setStatuses((p) => ({ ...p, [c.id]: "Pending" }))}
                              className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                              style={{ background: "#FEF3C7", color: "#D97706" }}
                            >
                              Revert
                            </button>
                          )}
                          {status === "Held — Refund Review" && (
                            <button
                              onClick={() => setStatuses((p) => ({ ...p, [c.id]: "Approved" }))}
                              className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                              style={{ background: "#EFF6FF", color: "#2563EB" }}
                            >
                              Release
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "reps" && (
        <div className="space-y-4">
          {REPS.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                    {r.name.split(" ").map((n) => n[0]).join("")}
                  </div>
                  <div>
                    <p className="font-bold" style={{ color: "#0C1B33" }}>{r.name}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{r.email}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono px-2 py-1 rounded" style={{ background: "#F3F4F6", color: "#6B7280" }}>{r.code}</span>
                  <span className="ml-2 text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: r.status === "Active" ? "#16A34A15" : "#C9A84C20", color: r.status === "Active" ? "#16A34A" : "#C9A84C" }}>
                    {r.status}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: "Leads", val: r.leads, color: "#0E7490" },
                  { label: "Conversions", val: r.conversions, color: "#16A34A" },
                  { label: "Rate", val: `${r.commission * 100}%`, color: "#7C3AED" },
                  { label: "Total Earned", val: `$${r.earned.toLocaleString()}`, color: "#C9A84C" },
                  { label: "Pending", val: `$${r.pending.toLocaleString()}`, color: r.pending > 0 ? "#D97706" : "#9CA3AF" },
                ].map((s) => (
                  <div key={s.label} className="p-3 rounded-xl border text-center" style={{ background: "#F8F9FB", borderColor: "#F3F4F6" }}>
                    <p className="text-xs mb-1" style={{ color: "#9CA3AF" }}>{s.label}</p>
                    <p className="text-base font-bold" style={{ color: s.color }}>{s.val}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
