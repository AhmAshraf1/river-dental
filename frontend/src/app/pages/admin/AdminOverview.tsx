import { useNavigate } from "react-router";
import { Users, Layers, AlertTriangle, DollarSign, ArrowRight } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminOverview() {
  const navigate = useNavigate();

  const { data: chartData } = useApi<any[]>("/admin/monthly-stats");
  const { data: stats,   loading: sl } = useApi<any>("/admin/stats");
  const { data: leads,   loading: ll } = useApi<any[]>("/admin/leads?limit=4");
  const { data: refunds, loading: rl } = useApi<any[]>("/refunds?status=decision_pending");
  const { data: commissions, loading: cl } = useApi<any[]>("/admin/commissions?status=pending");

  const loading = sl || ll || rl || cl;
  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading dashboard…</div>;

  const statusColors: Record<string, string> = {
    pending_review: "#D97706", approved: "#16A34A",
    in_discussion: "#0E7490", waitlisted: "#9CA3AF", declined: "#DC2626",
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.3rem" }}>HQ Admin Dashboard</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Real-time overview of leads, programs, cases, and financials.</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Leads",       val: stats?.totalLeads     ?? 0, icon: Users,     color: "#0E7490", path: "/admin/leads"       },
          { label: "Active Bookings",   val: stats?.activeBookings ?? 0, icon: Layers,    color: "#16A34A", path: "/admin/programs"    },
          { label: "Total Revenue",     val: `$${(stats?.totalRevenue ?? 0).toLocaleString()}`, icon: DollarSign, color: "#0C1B33", path: "/admin/commissions" },
          { label: "Pending Refunds",   val: stats?.pendingRefunds ?? 0, icon: AlertTriangle, color: "#DC2626", path: "/admin/refunds" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <button key={s.label} onClick={() => navigate(s.path)}
              className="bg-white rounded-xl p-4 border text-left hover:shadow-md transition-all group"
              style={{ borderColor: "#E8EAED" }}>
              <div className="flex items-start justify-between mb-2">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `${s.color}15` }}>
                  <Icon size={16} style={{ color: s.color }} />
                </div>
                <ArrowRight size={12} className="opacity-0 group-hover:opacity-100 transition-opacity mt-1" style={{ color: s.color }} />
              </div>
              <p className="text-xl font-bold" style={{ color: s.color }}>{s.val}</p>
              <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>{s.label}</p>
            </button>
          );
        })}
      </div>

      <div className="grid md:grid-cols-2 gap-6 [&>*]:min-w-0">
        {/* Real chart data from /admin/monthly-stats */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <p className="text-sm font-semibold mb-4" style={{ color: "#0C1B33" }}>Lead & Enrollment Trend</p>
          {(chartData ?? []).length === 0 ? (
            <div className="h-[200px] flex items-center justify-center text-sm" style={{ color: "#9CA3AF" }}>
              No data yet for the last 6 months.
            </div>
          ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData ?? []} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E8EAED" }} />
              <Bar dataKey="leads"    name="Leads"    fill="#0C1B33" radius={[3, 3, 0, 0]} />
              <Bar dataKey="enrolled" name="Enrolled" fill="#C9A84C" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          )}
        </div>

        {/* Recent Leads */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Recent Applications</p>
            <button onClick={() => navigate("/admin/leads")} className="text-xs min-h-10 lg:min-h-0 px-1" style={{ color: "#C9A84C" }}>View all →</button>
          </div>
          <div className="space-y-2">
            {(leads ?? []).map((l: any) => (
              <div key={l.id} className="flex items-center gap-3 py-2 border-b" style={{ borderColor: "#F8F9FB" }}>
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                  {l.last_name?.[0] ?? "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "#0C1B33" }}>{l.first_name} {l.last_name}</p>
                  <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{l.procedure_interest}</p>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0"
                  style={{ background: `${statusColors[l.status] ?? "#9CA3AF"}20`, color: statusColors[l.status] ?? "#9CA3AF" }}>
                  {l.status?.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 [&>*]:min-w-0">
        {/* Refund Flags */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-sm font-semibold flex items-center gap-2" style={{ color: "#0C1B33" }}>
              <AlertTriangle size={14} style={{ color: "#DC2626" }} />
              Open Refund Flags ({(refunds ?? []).length})
            </p>
            <button onClick={() => navigate("/admin/refunds")} className="text-xs min-h-10 lg:min-h-0 px-1" style={{ color: "#C9A84C" }}>Manage →</button>
          </div>
          {(refunds ?? []).map((r: any) => (
            <div key={r.id} className="p-4 rounded-xl mb-2 border" style={{ background: "#FEF2F2", borderColor: "#FECACA" }}>
              <p className="text-sm font-semibold" style={{ color: "#DC2626" }}>{r.dentist}</p>
              <p className="text-xs mt-0.5 mb-2" style={{ color: "#9CA3AF" }}>{r.program} · {r.actualCases}/{r.expectedCases} cases</p>
              <span className="text-xs" style={{ color: "#EF4444" }}>Decision deadline: {r.decisionDeadline}</span>
            </div>
          ))}
          {(refunds ?? []).length === 0 && <p className="text-xs" style={{ color: "#9CA3AF" }}>No open refund flags.</p>}
        </div>

        {/* Pending Commissions */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Pending Commissions</p>
            <button onClick={() => navigate("/admin/commissions")} className="text-xs min-h-10 lg:min-h-0 px-1" style={{ color: "#C9A84C" }}>Manage →</button>
          </div>
          {(commissions ?? []).map((c: any) => (
            <div key={c.id} className="flex items-center gap-3 py-2.5 border-b" style={{ borderColor: "#F3F4F6" }}>
              <div className="w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-bold"
                style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                {c.reps?.name?.split(" ").map((n: string) => n[0]).join("") ?? "?"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "#0C1B33" }}>{c.reps?.name ?? "—"}</p>
                <p className="text-xs truncate" title={c.bookings?.id} style={{ color: "#9CA3AF" }}>{c.bookings?.id ?? "—"}</p>
              </div>
              <p className="text-sm font-bold" style={{ color: "#D97706" }}>${c.commission_amount?.toLocaleString() ?? "—"}</p>
            </div>
          ))}
          {(commissions ?? []).length === 0 && <p className="text-xs" style={{ color: "#9CA3AF" }}>No pending commissions.</p>}
        </div>
      </div>
    </div>
  );
}