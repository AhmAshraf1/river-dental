import { useState as useState2 } from "react";
import { Copy, CheckCircle2 as CheckCircle2R, Plus, ExternalLink } from "lucide-react";
import { useApi as useApi2, apiCall as apiCall2 } from "../../../hooks/useApi";

export default function AdminReps() {
  const [copied,     setCopied    ] = useState2<string | null>(null);
  const [showCreate, setShowCreate] = useState2(false);
  const [newRep,     setNewRep    ] = useState2({ name: "", email: "", commission: "7" });
  const [creating,   setCreating  ] = useState2(false);
  const [createErr,  setCreateErr ] = useState2<string | null>(null);

  const { data: reps, loading, refetch } = useApi2<any[]>("/admin/reps");

  // Real API
  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback for browsers that block clipboard without user gesture
      const el = document.createElement("textarea");
      el.value = code;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    }
  };

  // Wired to POST /admin/reps
  const handleCreate = async () => {
    if (!newRep.name.trim() || !newRep.email.trim()) {
      setCreateErr("Name and email are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newRep.email.trim())) { setCreateErr("Enter a valid email address."); return; }
    const pct = Number(newRep.commission);
    if (newRep.commission.trim() === "" || isNaN(pct) || pct < 0 || pct > 100) { setCreateErr("Commission must be a number from 0 to 100."); return; }
    setCreating(true);
    setCreateErr(null);
    const res = await apiCall2("POST", "/admin/reps", {
      name:           newRep.name.trim(),
      email:          newRep.email.trim().toLowerCase(),
      commissionRate: Number(newRep.commission) / 100,
    });
    setCreating(false);
    if (res.ok) {
      refetch();
      setShowCreate(false);
      setNewRep({ name: "", email: "", commission: "7" });
    } else {
      setCreateErr(res.error ?? "Failed to create rep.");
    }
  };

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading reps…</div>;

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Rep Tracking</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>
            Manage referral codes, track UTM sources, and assign commissions manually.
          </p>
        </div>
        <button onClick={() => { setShowCreate(true); setCreateErr(null); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-sm font-semibold"
          style={{ background: "#C9A84C", color: "#0C1B33" }}>
          <Plus size={14} /> Generate Rep Code
        </button>
      </div>

      <div className="p-4 rounded-xl border mb-6 flex gap-3" style={{ background: "#EFF6FF", borderColor: "#BFDBFE" }}>
        <ExternalLink size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#2563EB" }} />
        <div>
          <p className="text-sm font-semibold mb-0.5" style={{ color: "#1E40AF" }}>Rep Tracking</p>
          <p className="text-xs" style={{ color: "#1D4ED8" }}>
            Reps receive unique referral codes and UTM links. Full rep login dashboard is scheduled for a future phase.
            <br />UTM format: <span className="font-mono break-all">?utm_source=rep&utm_medium=referral&utm_campaign=[CODE]</span>
          </p>
        </div>
      </div>

      {showCreate && (
        <div className="bg-white rounded-2xl border p-4 sm:p-6 mb-6" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>Generate New Rep Code</h3>
            <button type="button" aria-label="Close" onClick={() => setShowCreate(false)} className="text-xs min-w-10 min-h-10 lg:min-w-0 lg:min-h-0 inline-flex items-center justify-center focus-visible:ring-2 focus-visible:ring-[#C9A84C] focus-visible:ring-offset-2 rounded" style={{ color: "#9CA3AF" }}>✕</button>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rep-name" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Rep Full Name *</label>
              <input id="rep-name" className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                value={newRep.name} onChange={(e) => setNewRep({ ...newRep, name: e.target.value })} placeholder="Jane Smith" />
            </div>
            <div>
              <label htmlFor="rep-email" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Email Address *</label>
              <input id="rep-email" className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                value={newRep.email} onChange={(e) => setNewRep({ ...newRep, email: e.target.value })} placeholder="jane@company.com" />
            </div>
            <div>
              <label htmlFor="rep-commission" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Commission Rate (%)</label>
              <input id="rep-commission" type="number" min={0} max={100}
                className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                value={newRep.commission} onChange={(e) => setNewRep({ ...newRep, commission: e.target.value })} placeholder="7" />
            </div>
          </div>
          <div className="mt-4 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
            Code will be auto-generated as:{" "}
            <span className="font-mono font-bold" style={{ color: "#0C1B33" }}>
              {newRep.name ? newRep.name.split(" ").map((n) => n[0]).join("").toUpperCase() : "XX"}-{new Date().getFullYear()}
            </span>
          </div>
          {createErr && (
            <p className="text-xs mt-2" style={{ color: "#DC2626" }}>{createErr}</p>
          )}
          <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t" style={{ borderColor: "#F3F4F6" }}>
            <button onClick={() => setShowCreate(false)}
              className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button onClick={handleCreate} disabled={creating}
              className="flex items-center gap-2 px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold"
              style={{ background: creating ? "#9CA3AF" : "#0C1B33", color: "white" }}>
              {creating ? "Creating…" : "Generate Code"}
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr style={{ background: "#F8F9FB" }}>
                {["Rep Name", "Referral Code", "UTM Link", "Commission", "Leads", "Status", "Created"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(reps ?? []).map((r: any) => (
                <tr key={r.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                        style={{ background: "#C9A84C20", color: "#C9A84C" }}>
                        {r.name?.split(" ").map((n: string) => n[0]).join("") ?? "?"}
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
                      {/* Real clipboard API */}
                      <button type="button" aria-label={`Copy code ${r.code}`} onClick={() => handleCopy(r.code)} className="p-1 min-w-10 min-h-10 lg:min-w-0 lg:min-h-0 inline-flex items-center justify-center rounded hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-[#C9A84C] focus-visible:ring-offset-2">
                        {copied === r.code
                          ? <CheckCircle2R size={12} style={{ color: "#16A34A" }} />
                          : <Copy size={12} style={{ color: "#9CA3AF" }} />}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="font-mono text-xs" style={{ color: "#9CA3AF" }}>?utm_campaign={r.code.toLowerCase()}</span>
                  </td>
                  <td className="px-4 py-3.5" style={{ color: "#7C3AED" }}>{((r.commission_rate ?? 0) * 100).toFixed(0)}%</td>
                  <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{r.leads_count ?? 0}</td>
                  <td className="px-4 py-3.5">
                    <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                      style={{ background: r.status === "active" ? "#16A34A15" : "#C9A84C20", color: r.status === "active" ? "#16A34A" : "#C9A84C" }}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>
                    {r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"}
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