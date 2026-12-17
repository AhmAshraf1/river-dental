import { useState } from "react";
import { Search, Eye, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";


const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  approved:       { bg: "#16A34A15", text: "#16A34A" },
  pending_review: { bg: "#FEF3C7",   text: "#D97706" },
  in_discussion:  { bg: "#EFF6FF",   text: "#2563EB" },
  declined:       { bg: "#FEF2F2",   text: "#DC2626" },
};

const QUOTE_LABEL: Record<string, string> = {
  "2h": "Within 2 hours", "24h": "Within 24 hours", "48h": "Within 48 hours", "3-5d": "3–5 business days",
};

export default function AdminProviderApplications() {
  const [search,   setSearch  ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);
  const [notes,    setNotes   ] = useState("");
  const [files,    setFiles   ] = useState<{ photos: string[]; agreement: string | null } | null>(null);
  const [error,    setError   ] = useState<string | null>(null);

  const { data: apps, loading, refetch } = useApi<any[]>("/admin/provider-applications");

  const filtered = (apps ?? []).filter((a) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      a.legal_name?.toLowerCase().includes(q) ||
      a.email?.toLowerCase().includes(q) ||
      a.country?.toLowerCase().includes(q)
    );
  });

  const selectedApp = (apps ?? []).find((a) => a.id === selected);

  const select = async (id: string) => {
    if (selected === id) { setSelected(null); return; }
    setSelected(id);
    setFiles(null);
    setError(null);
    const app = (apps ?? []).find((a) => a.id === id);
    setNotes(app?.admin_notes ?? "");
    if ((app?.media_paths?.length ?? 0) > 0 || app?.agreement_path) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${API}/admin/provider-applications/${id}/files`, {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        });
        if (res.ok) setFiles(await res.json());
      } catch { /* files are optional — ignore */ }
    }
  };

  const updateStatus = async (id: string, status: string) => {
    setError(null);
    if (status === "declined") {
      if (!notes.trim()) { setError("Add a note explaining the decision — it is emailed to the applicant."); return; }
      if (!window.confirm("Decline this application? The applicant will be emailed right away.")) return;
    }
    if (status === "approved" && !window.confirm("Approve this application and create the provider record?")) return;
    setUpdating(id);
    // "" clears the stored note; the server keeps the old one only when the field is omitted
    const res = await apiCall("PUT", `/admin/provider-applications/${id}/status`, { status, admin_notes: notes.trim() });
    if (res.ok) refetch(); else setError(res.error ?? "Update failed");
    setUpdating(null);
  };

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading provider applications…</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Provider Applications</h2>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>{filtered.length} of {(apps ?? []).length} applications</p>
      </div>

      <div className="bg-white rounded-xl border p-4 mb-5" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2 border rounded-lg px-3 py-2" style={{ borderColor: "#E8EAED" }}>
          <Search size={14} style={{ color: "#9CA3AF" }} />
          <input type="search" aria-label="Search provider applications" className="flex-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C] focus-visible:ring-offset-2 rounded" placeholder="Search name, email or country…"
            value={search} onChange={(e) => setSearch(e.target.value)} style={{ color: "#0C1B33" }} />
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-5">
        <div className="flex-1 min-w-0 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Provider", "Type", "Location", "Specialities", "Submitted", "Status", ""].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((a: any) => {
                  const sc = STATUS_COLORS[a.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  return (
                    <tr key={a.id} className="border-t cursor-pointer transition-colors"
                      style={{ borderColor: "#F3F4F6", background: selected === a.id ? "#FFFDF5" : "white" }}
                      onClick={() => select(a.id)}>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold" style={{ color: "#0C1B33" }}>{a.legal_name}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{a.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{a.provider_type}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{a.city}, {a.country}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{(a.specialties ?? []).slice(0, 2).join(", ")}{(a.specialties ?? []).length > 2 ? "…" : ""}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{a.submitted_at ? new Date(a.submitted_at).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>
                          {a.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-1 rounded-lg inline-block" style={{ background: "#0C1B3315", color: "#0C1B33" }}><Eye size={11} /></span>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No provider applications yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedApp && (
          <div className="w-full lg:w-80 flex-shrink-0 bg-white rounded-2xl border p-5 self-start" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Application Detail</p>
            <p className="text-base font-bold mb-0.5" style={{ color: "#0C1B33" }}>{selectedApp.legal_name}</p>
            <p className="text-xs mb-4 break-all" style={{ color: "#9CA3AF" }}>{selectedApp.trading_name || selectedApp.email}</p>
            {[
              { label: "Type",           val: selectedApp.provider_type },
              { label: "Address",        val: `${selectedApp.street}, ${selectedApp.city}, ${selectedApp.country}` },
              { label: "Branches",       val: selectedApp.branches },
              { label: "CR number",      val: selectedApp.cr_number },
              { label: "License no.",    val: selectedApp.license_number },
              { label: "Chairs",         val: selectedApp.chairs },
              { label: "Trainee seats",  val: selectedApp.trainee_capacity },
              { label: "Specialities",   val: [...(selectedApp.specialties ?? []), selectedApp.specialty_other].filter(Boolean).join(", ") },
              { label: "Quote time",     val: QUOTE_LABEL[selectedApp.quote_turnaround] ?? selectedApp.quote_turnaround },
              { label: "Accreditations", val: [...(selectedApp.accreditations ?? []), selectedApp.accreditation_other].filter(Boolean).join(", ") },
              { label: "Contact",        val: [selectedApp.contact_person, selectedApp.contact_role].filter(Boolean).join(" — ") },
              { label: "Phone",          val: selectedApp.phone },
              { label: "Website",        val: selectedApp.website },
              { label: "Hours",          val: selectedApp.operating_hours },
              { label: "Languages",      val: selectedApp.languages },
              { label: "Years operating",val: selectedApp.years_operating },
              { label: "Terms accepted", val: selectedApp.agreement_accepted_at ? `${new Date(selectedApp.agreement_accepted_at).toLocaleDateString()} (v${selectedApp.agreement_version})` : "—" },
            ].map((r) => (
              <div key={r.label} className="flex justify-between gap-3 py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF", flexShrink: 0 }}>{r.label}</span>
                <span className="text-right break-words min-w-0" style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val ?? "—"}</span>
              </div>
            ))}

            {selectedApp.notes && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                <p className="font-semibold mb-1" style={{ color: "#374151" }}>Applicant notes</p>
                {selectedApp.notes}
              </div>
            )}

            {files && (files.photos.length > 0 || files.agreement) && (
              <div className="mt-3">
                <p className="text-xs font-semibold mb-2" style={{ color: "#9CA3AF" }}>Files</p>
                <div className="flex flex-wrap gap-1.5">
                  {files.photos.map((u, i) => (
                    <a key={u} href={u} target="_blank" rel="noreferrer">
                      <img src={u} alt={`Photo ${i + 1}`} className="rounded-md border" style={{ width: 56, height: 56, objectFit: "cover", borderColor: "#E8EAED" }} />
                    </a>
                  ))}
                </div>
                {files.agreement && (
                  <a href={files.agreement} target="_blank" rel="noreferrer" className="inline-block mt-2 text-xs font-semibold" style={{ color: "#1A3A6B" }}>
                    View agreement document →
                  </a>
                )}
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="provider-admin-note" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Admin note (emailed on decline)</label>
              <textarea id="provider-admin-note" maxLength={2000} className="w-full px-3 py-2 text-xs rounded-lg border outline-none" rows={2}
                style={{ borderColor: "#E8EAED", color: "#0C1B33", resize: "none" }}
                value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            {error && <p role="alert" className="text-xs mt-2" style={{ color: "#DC2626" }}>{error}</p>}

            <div className="mt-3 flex flex-col gap-2">
              <button disabled={updating === selectedApp.id || selectedApp.status === "approved"}
                onClick={() => updateStatus(selectedApp.id, "approved")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#16A34A", color: "white", opacity: selectedApp.status === "approved" ? 0.5 : 1 }}>
                <CheckCircle2 size={12} /> Approve &amp; Create Provider
              </button>
              <button disabled={updating === selectedApp.id}
                onClick={() => updateStatus(selectedApp.id, "in_discussion")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#FEF3C7", color: "#D97706" }}>
                <Clock size={12} /> In Discussion
              </button>
              <button disabled={updating === selectedApp.id}
                onClick={() => updateStatus(selectedApp.id, "declined")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#FEF2F2", color: "#DC2626" }}>
                <XCircle size={12} /> Decline
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
