import { useState } from "react";
import { Copy, CheckCircle2, Plus, ExternalLink } from "lucide-react";
import { REPS } from "../../data/mockData";

export default function AdminReps() {
  const [copied, setCopied] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newRep, setNewRep] = useState({ name: "", email: "", commission: "7" });
  const [saved, setSaved] = useState(false);

  const handleCopy = (code: string) => {
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCreate = () => {
    setSaved(true);
    setTimeout(() => { setSaved(false); setShowCreate(false); }, 2000);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Rep Tracking</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>
            Manage referral codes, track UTM sources, and assign commissions manually. Full rep portal in Phase 2.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold"
          style={{ background: "#C9A84C", color: "#0C1B33" }}
        >
          <Plus size={14} /> Generate Rep Code
        </button>
      </div>

      {/* Info Banner */}
      <div className="p-4 rounded-xl border mb-6 flex gap-3" style={{ background: "#EFF6FF", borderColor: "#BFDBFE" }}>
        <ExternalLink size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#2563EB" }} />
        <div>
          <p className="text-sm font-semibold mb-0.5" style={{ color: "#1E40AF" }}>MVP Rep Tracking</p>
          <p className="text-xs" style={{ color: "#1D4ED8" }}>
            Reps receive unique referral codes and UTM links. Admin assigns commissions manually here. Full rep login dashboard is scheduled for Phase 2.
            <br />UTM format: <span className="font-mono">?utm_source=rep&utm_medium=referral&utm_campaign=[CODE]</span>
          </p>
        </div>
      </div>

      {/* Create Rep Form */}
      {showCreate && (
        <div className="bg-white rounded-2xl border p-6 mb-6" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>Generate New Rep Code</h3>
            <button onClick={() => setShowCreate(false)} className="text-xs" style={{ color: "#9CA3AF" }}>✕</button>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Rep Full Name *</label>
              <input className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none" style={{ borderColor: "#E8EAED", color: "#0C1B33" }} value={newRep.name} onChange={(e) => setNewRep({ ...newRep, name: e.target.value })} placeholder="Jane Smith" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Email Address</label>
              <input className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none" style={{ borderColor: "#E8EAED", color: "#0C1B33" }} value={newRep.email} onChange={(e) => setNewRep({ ...newRep, email: e.target.value })} placeholder="jane@company.com" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Commission Rate (%)</label>
              <input type="number" className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none" style={{ borderColor: "#E8EAED", color: "#0C1B33" }} value={newRep.commission} onChange={(e) => setNewRep({ ...newRep, commission: e.target.value })} placeholder="7" />
            </div>
          </div>
          <div className="mt-4 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
            A unique referral code will be auto-generated in format: <span className="font-mono font-bold" style={{ color: "#0C1B33" }}>
              {newRep.name ? newRep.name.split(" ").map((n) => n[0]).join("").toUpperCase() : "XX"}-2026
            </span>
          </div>
          <div className="flex justify-end gap-2 mt-4 pt-4 border-t" style={{ borderColor: "#F3F4F6" }}>
            <button onClick={() => setShowCreate(false)} className="px-5 py-2 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button onClick={handleCreate} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold" style={{ background: "#0C1B33", color: "white" }}>
              {saved ? <><CheckCircle2 size={13} /> Created!</> : "Generate Code"}
            </button>
          </div>
        </div>
      )}

      {/* Reps Table */}
      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "#F8F9FB" }}>
                {["Rep Name", "Referral Code", "UTM Link", "Leads", "Conv.", "Rate", "Earned", "Pending", "Status"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {REPS.map((r) => (
                <tr key={r.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                        {r.name.split(" ").map((n) => n[0]).join("")}
                      </div>
                      <div>
                        <p className="font-semibold" style={{ color: "#0C1B33" }}>{r.name}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{r.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs px-2 py-1 rounded" style={{ background: "#F3F4F6", color: "#374151" }}>{r.code}</span>
                      <button
                        onClick={() => handleCopy(r.code)}
                        className="p-1 rounded transition-all hover:bg-gray-100"
                      >
                        {copied === r.code
                          ? <CheckCircle2 size={12} style={{ color: "#16A34A" }} />
                          : <Copy size={12} style={{ color: "#9CA3AF" }} />
                        }
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-xs" style={{ color: "#9CA3AF" }}>
                      ?utm_campaign={r.code.toLowerCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{r.leads}</td>
                  <td className="px-4 py-3.5 font-semibold" style={{ color: "#16A34A" }}>{r.conversions}</td>
                  <td className="px-4 py-3.5" style={{ color: "#7C3AED" }}>{(r.commission * 100).toFixed(0)}%</td>
                  <td className="px-4 py-3.5 font-bold" style={{ color: "#C9A84C" }}>${r.earned.toLocaleString()}</td>
                  <td className="px-4 py-3.5 font-semibold" style={{ color: r.pending > 0 ? "#D97706" : "#9CA3AF" }}>
                    {r.pending > 0 ? `$${r.pending.toLocaleString()}` : "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: r.status === "Active" ? "#16A34A15" : "#C9A84C20", color: r.status === "Active" ? "#16A34A" : "#C9A84C" }}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
