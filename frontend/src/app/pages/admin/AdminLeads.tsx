import { useState } from "react";
import { Search, Filter, ChevronDown, Eye, CheckCircle2, XCircle, Clock } from "lucide-react";
import { LEADS } from "../../data/mockData";

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  "Approved": { bg: "#16A34A15", text: "#16A34A" },
  "Pending Review": { bg: "#FEF3C7", text: "#D97706" },
  "In Discussion": { bg: "#EFF6FF", text: "#2563EB" },
  "Waitlisted": { bg: "#F3F4F6", text: "#6B7280" },
};

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  "Dentist": { bg: "#0E749015", text: "#0E7490" },
  "DSO": { bg: "#7C3AED15", text: "#7C3AED" },
};

export default function AdminLeads() {
  const [search, setSearch] = useState("");
  const [filterCountry, setFilterCountry] = useState("All");
  const [filterProcedure, setFilterProcedure] = useState("All");
  const [filterRep, setFilterRep] = useState("All");
  const [selected, setSelected] = useState<string | null>(null);

  const countries = ["All", ...Array.from(new Set(LEADS.map((l) => l.country)))];
  const procedures = ["All", ...Array.from(new Set(LEADS.map((l) => l.procedure)))];
  const reps = ["All", ...Array.from(new Set(LEADS.map((l) => l.rep)))];

  const filtered = LEADS.filter((l) => {
    const matchSearch = search === "" || l.name.toLowerCase().includes(search.toLowerCase()) || l.email.toLowerCase().includes(search.toLowerCase());
    const matchCountry = filterCountry === "All" || l.country === filterCountry;
    const matchProc = filterProcedure === "All" || l.procedure === filterProcedure;
    const matchRep = filterRep === "All" || l.rep === filterRep;
    return matchSearch && matchCountry && matchProc && matchRep;
  });

  const selectedLead = LEADS.find((l) => l.id === selected);

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Lead Management</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>{filtered.length} of {LEADS.length} applications</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold" style={{ background: "#C9A84C", color: "#0C1B33" }}>
          + Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border p-4 mb-5 flex flex-wrap gap-3 items-center" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2 flex-1 min-w-48 border rounded-lg px-3 py-2" style={{ borderColor: "#E8EAED" }}>
          <Search size={14} style={{ color: "#9CA3AF" }} />
          <input
            className="flex-1 text-sm outline-none"
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ color: "#0C1B33" }}
          />
        </div>
        {[
          { label: "Country", val: filterCountry, opts: countries, set: setFilterCountry },
          { label: "Procedure", val: filterProcedure, opts: procedures, set: setFilterProcedure },
          { label: "Rep", val: filterRep, opts: reps, set: setFilterRep },
        ].map((f) => (
          <div key={f.label} className="relative">
            <select
              className="text-xs pl-3 pr-7 py-2 rounded-lg border appearance-none outline-none cursor-pointer"
              style={{ borderColor: "#E8EAED", color: "#374151", background: "white" }}
              value={f.val}
              onChange={(e) => f.set(e.target.value)}
            >
              {f.opts.map((o) => <option key={o} value={o}>{f.label}: {o}</option>)}
            </select>
            <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#9CA3AF" }} />
          </div>
        ))}
      </div>

      <div className="flex gap-5">
        {/* Table */}
        <div className="flex-1 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Name", "Type", "Procedure", "Destination", "Rep", "Applied", "Status", "Action"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => {
                  const sc = STATUS_COLORS[l.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  const tc = TYPE_COLORS[l.type] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  const isSelected = selected === l.id;
                  return (
                    <tr
                      key={l.id}
                      className="border-t cursor-pointer transition-colors"
                      style={{ borderColor: "#F3F4F6", background: isSelected ? "#FFFDF5" : "white" }}
                      onClick={() => setSelected(isSelected ? null : l.id)}
                    >
                      <td className="px-4 py-3.5">
                        <div>
                          <p className="font-semibold" style={{ color: "#0C1B33" }}>{l.name}</p>
                          <p className="text-xs" style={{ color: "#9CA3AF" }}>{l.email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: tc.bg, color: tc.text }}>{l.type}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{l.procedure}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{l.destination}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{l.rep}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{l.appliedDate}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>{l.status}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button className="text-xs px-2 py-1 rounded-lg font-semibold" style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                          <Eye size={11} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Panel */}
        {selectedLead && (
          <div className="w-72 flex-shrink-0 bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Lead Detail</p>
            <p className="text-base font-bold mb-0.5" style={{ color: "#0C1B33" }}>{selectedLead.name}</p>
            <p className="text-xs mb-4" style={{ color: "#9CA3AF" }}>{selectedLead.email}</p>
            {[
              { label: "Type", val: selectedLead.type },
              { label: "Country", val: `${selectedLead.country}, ${selectedLead.state}` },
              { label: "Procedure", val: selectedLead.procedure },
              { label: "Level", val: selectedLead.level },
              { label: "Destination", val: selectedLead.destination },
              { label: "Timeline", val: selectedLead.timeline },
              { label: "Funding", val: selectedLead.funded },
              { label: "Rep Source", val: `${selectedLead.rep} (${selectedLead.repCode})` },
              { label: "Suitability", val: selectedLead.programSuitability },
            ].map((r) => (
              <div key={r.label} className="flex justify-between py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val}</span>
              </div>
            ))}
            {selectedLead.notes && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                <p className="font-semibold mb-1" style={{ color: "#374151" }}>Notes</p>
                {selectedLead.notes}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full" style={{ background: "#16A34A", color: "white" }}>
                <CheckCircle2 size={12} /> Approve
              </button>
              <button className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full" style={{ background: "#FEF3C7", color: "#D97706" }}>
                <Clock size={12} /> Mark Pending
              </button>
              <button className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full" style={{ background: "#FEF2F2", color: "#DC2626" }}>
                <XCircle size={12} /> Decline
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
