import { useState } from "react";
import { Download } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { toCsv, downloadCsv, localDateStamp, type CsvColumn } from "../../../lib/csv";

const COMMISSION_EXPORT_COLUMNS: CsvColumn[] = [
  { key: "reps",              label: "Rep",             format: (v) => (v as { name?: string } | null)?.name ?? "" },
  { key: "reps",              label: "Rep Code",        format: (v) => (v as { code?: string } | null)?.code ?? "" },
  { key: "dentist_name",      label: "Dentist"          },
  { key: "program",           label: "Program"          },
  { key: "sale_amount",       label: "Sale"             },
  { key: "commission_pct",    label: "Commission Rate", format: (v) => `${(Number(v ?? 0) * 100).toFixed(0)}%` },
  { key: "commission_amount", label: "Commission"       },
  { key: "status",            label: "Status"           },
];

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  approved:             { bg: "#16A34A15", text: "#16A34A" },
  pending:              { bg: "#FEF3C7",   text: "#D97706" },
  held_refund_review:   { bg: "#FEF2F2",   text: "#DC2626" },
};

export default function AdminCommissions() {
  const [activeTab,  setActiveTab ] = useState<"commissions" | "reps">("commissions");
  const [processing, setProcessing] = useState<string | null>(null);

  const { data: commissions, loading: cl, refetch: refetchC } = useApi<any[]>("/admin/commissions");
  const { data: reps,        loading: rl                     } = useApi<any[]>("/admin/reps");

  const changeStatus = async (id: string, status: string) => {
    setProcessing(id);
    const res = await apiCall("PUT", `/admin/commissions/${id}/status`, { status });
    if (res.ok) refetchC();
    setProcessing(null);
  };

  const loading = cl || rl;
  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading commissions…</div>;

  const totalAll      = (commissions ?? []).reduce((s, c) => s + (c.commission_amount ?? 0), 0);
  const totalApproved = (commissions ?? []).filter(c => c.status === "approved").reduce((s, c) => s + (c.commission_amount ?? 0), 0);
  const totalPending  = (commissions ?? []).filter(c => c.status === "pending").reduce((s, c) => s + (c.commission_amount ?? 0), 0);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Commission Tracker</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Track rep commissions and manage approval status.</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-3 gap-3 sm:gap-4 mb-6">
        {[
          { label: "Total Commissions", val: `$${totalAll.toLocaleString()}`,      color: "#0C1B33" },
          { label: "Approved / Paid",   val: `$${totalApproved.toLocaleString()}`, color: "#16A34A" },
          { label: "Pending Approval",  val: `$${totalPending.toLocaleString()}`,  color: "#D97706" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b mb-5" style={{ borderColor: "#E8EAED" }}>
        {(["commissions", "reps"] as const).map((t) => (
          <button key={t} onClick={() => setActiveTab(t)}
            className="px-4 sm:px-5 py-3 text-sm font-semibold border-b-2 transition-all capitalize whitespace-nowrap"
            style={{
              borderBottomColor: activeTab === t ? "#C9A84C" : "transparent",
              color: activeTab === t ? "#0C1B33" : "#9CA3AF",
            }}>
            {t === "commissions" ? "Commission Records" : "Rep Summary"}
          </button>
        ))}
      </div>

      {activeTab === "commissions" && (
        <>
        <div className="flex justify-end mb-3">
          <button
            type="button"
            disabled={(commissions ?? []).length === 0}
            onClick={() => downloadCsv(`river-dental-training-commissions-${localDateStamp()}.csv`, toCsv(commissions ?? [], COMMISSION_EXPORT_COLUMNS))}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: "#0C1B3315", color: "#0C1B33" }}>
            <Download size={13} /> Export CSV
          </button>
        </div>
        <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Rep", "Code", "Dentist", "Program", "Sale", "Rate", "Commission", "Status", "Actions"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(commissions ?? []).map((c: any) => {
                  const ss   = STATUS_STYLES[c.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  const busy = processing === c.id;
                  return (
                    <tr key={c.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                      <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{c.reps?.name ?? "—"}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded font-mono" style={{ background: "#F3F4F6", color: "#6B7280" }}>{c.reps?.code ?? "—"}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.dentist_name ?? "—"}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.program ?? "—"}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>${(c.sale_amount ?? 0).toLocaleString()}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{((c.commission_pct ?? 0) * 100).toFixed(0)}%</td>
                      <td className="px-4 py-3.5 font-bold" style={{ color: "#C9A84C" }}>${(c.commission_amount ?? 0).toLocaleString()}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: ss.bg, color: ss.text }}>
                          {c.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {c.status === "pending" && (
                          <button disabled={busy} onClick={() => changeStatus(c.id, "approved")}
                            className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                            style={{ background: "#16A34A15", color: "#16A34A" }}>
                            {busy ? "…" : "Approve"}
                          </button>
                        )}
                        {c.status === "approved" && (
                          <button disabled={busy} onClick={() => changeStatus(c.id, "pending")}
                            className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                            style={{ background: "#FEF3C7", color: "#D97706" }}>
                            {busy ? "…" : "Revert"}
                          </button>
                        )}
                        {c.status === "held_refund_review" && (
                          <button disabled={busy} onClick={() => changeStatus(c.id, "approved")}
                            className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                            style={{ background: "#EFF6FF", color: "#2563EB" }}>
                            {busy ? "…" : "Release"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {activeTab === "reps" && (
        <div className="space-y-4">
          {(reps ?? []).map((r: any) => (
            <div key={r.id} className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 mb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-sm font-bold"
                    style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                    {r.name?.split(" ").map((n: string) => n[0]).join("") ?? "?"}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold" style={{ color: "#0C1B33" }}>{r.name}</p>
                    <p className="text-xs break-all" style={{ color: "#9CA3AF" }} title={r.email}>{r.email}</p>
                  </div>
                </div>
                <span className="text-xs font-mono px-2 py-1 rounded" style={{ background: "#F3F4F6", color: "#6B7280" }}>{r.code}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  { label: "Commission Rate", val: `${((r.commission_rate ?? 0) * 100).toFixed(0)}%`, color: "#7C3AED" },
                  { label: "Leads",           val: r.leads_count ?? 0,                                 color: "#0E7490" },
                  { label: "Created",         val: r.created_at ? new Date(r.created_at).toLocaleDateString() : "—", color: "#9CA3AF" },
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