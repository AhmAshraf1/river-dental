import { useNavigate } from "react-router";
import { Users, Layers, FlaskConical, AlertTriangle, DollarSign, TrendingUp, Building2, ArrowRight } from "lucide-react";
import { ADMIN_STATS, LEADS, CASES, REFUND_FLAGS, COMMISSIONS } from "../../data/mockData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const chartData = [
  { month: "Sep", leads: 4, enrolled: 2 },
  { month: "Oct", leads: 7, enrolled: 5 },
  { month: "Nov", leads: 9, enrolled: 6 },
  { month: "Dec", leads: 6, enrolled: 4 },
  { month: "Jan", leads: 12, enrolled: 9 },
  { month: "Feb", leads: 9, enrolled: 6 },
];

export default function AdminOverview() {
  const navigate = useNavigate();

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.3rem" }}>HQ Admin Dashboard</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Real-time overview of leads, programs, cases, and financials.</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Leads", val: ADMIN_STATS.totalLeads, icon: Users, color: "#0E7490", path: "/admin/leads" },
          { label: "Approved Dentists", val: ADMIN_STATS.approvedDentists, icon: Users, color: "#16A34A", path: "/admin/leads" },
          { label: "Active Programs", val: ADMIN_STATS.activePrograms, icon: Layers, color: "#C9A84C", path: "/admin/programs" },
          { label: "Completed Programs", val: ADMIN_STATS.completedPrograms, icon: Layers, color: "#7C3AED", path: "/admin/programs" },
          { label: "Total Revenue", val: `$${ADMIN_STATS.totalRevenue.toLocaleString()}`, icon: DollarSign, color: "#0C1B33", path: "/admin/commissions" },
          { label: "Pending Commissions", val: `$${ADMIN_STATS.pendingCommissions.toLocaleString()}`, icon: DollarSign, color: "#D97706", path: "/admin/commissions" },
          { label: "Open Refund Flags", val: ADMIN_STATS.openRefundFlags, icon: AlertTriangle, color: "#DC2626", path: "/admin/refunds" },
          { label: "Active Reps", val: ADMIN_STATS.repCount, icon: Building2, color: "#0E7490", path: "/admin/reps" },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              onClick={() => navigate(s.path)}
              className="bg-white rounded-xl p-4 border text-left hover:shadow-md transition-all group"
              style={{ borderColor: "#E8EAED" }}
            >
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

      <div className="grid md:grid-cols-2 gap-6">
        {/* Chart */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <p className="text-sm font-semibold mb-4" style={{ color: "#0C1B33" }}>Lead & Enrollment Trend</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <YAxis tick={{ fontSize: 11, fill: "#9CA3AF" }} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E8EAED" }}
              />
              <Bar dataKey="leads" name="Leads" fill="#0C1B33" radius={[3, 3, 0, 0]} />
              <Bar dataKey="enrolled" name="Enrolled" fill="#C9A84C" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recent Leads */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Recent Applications</p>
            <button onClick={() => navigate("/admin/leads")} className="text-xs" style={{ color: "#C9A84C" }}>View all →</button>
          </div>
          <div className="space-y-2">
            {LEADS.slice(0, 4).map((l) => {
              const statusColors: Record<string, string> = {
                "Approved": "#16A34A",
                "Pending Review": "#D97706",
                "In Discussion": "#0E7490",
                "Waitlisted": "#9CA3AF",
              };
              return (
                <div key={l.id} className="flex items-center gap-3 py-2 border-b" style={{ borderColor: "#F8F9FB" }}>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                    {l.name.split(" ").slice(-1)[0][0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: "#0C1B33" }}>{l.name}</p>
                    <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{l.procedure}</p>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0" style={{ background: `${statusColors[l.status] ?? "#9CA3AF"}20`, color: statusColors[l.status] ?? "#9CA3AF" }}>
                    {l.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Refund Alerts + Pending Commissions */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Refund Flags */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold flex items-center gap-2" style={{ color: "#0C1B33" }}>
              <AlertTriangle size={14} style={{ color: "#DC2626" }} />
              Open Refund Flags ({ADMIN_STATS.openRefundFlags})
            </p>
            <button onClick={() => navigate("/admin/refunds")} className="text-xs" style={{ color: "#C9A84C" }}>Manage →</button>
          </div>
          {REFUND_FLAGS.filter((r) => r.status === "Decision Pending").map((r) => (
            <div key={r.id} className="p-4 rounded-xl mb-2 border" style={{ background: "#FEF2F2", borderColor: "#FECACA" }}>
              <p className="text-sm font-semibold" style={{ color: "#DC2626" }}>{r.dentist}</p>
              <p className="text-xs mt-0.5 mb-2" style={{ color: "#9CA3AF" }}>{r.program} · {r.actualCases}/{r.expectedCases} cases</p>
              <div className="flex items-center gap-3">
                <span className="text-xs" style={{ color: "#EF4444" }}>Decision deadline: {r.decisionDeadline}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Pending Commissions */}
        <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Pending Commissions</p>
            <button onClick={() => navigate("/admin/commissions")} className="text-xs" style={{ color: "#C9A84C" }}>Manage →</button>
          </div>
          {COMMISSIONS.filter((c) => c.status === "Pending").map((c) => (
            <div key={c.id} className="flex items-center gap-3 py-2.5 border-b" style={{ borderColor: "#F3F4F6" }}>
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                {c.rep.split(" ").map((n) => n[0]).join("")}
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold" style={{ color: "#0C1B33" }}>{c.rep}</p>
                <p className="text-xs" style={{ color: "#9CA3AF" }}>{c.dentist}</p>
              </div>
              <p className="text-sm font-bold" style={{ color: "#D97706" }}>${c.commissionAmount}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
