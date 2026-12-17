import { useState } from "react";
import { Search, Eye, CheckCircle2, XCircle, Clock } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";
import { apiCallCoded, MIGRATION_MSG } from "../../../lib/apiCode";
import AppModal from "../../components/ui/AppModal";
import ReasonDialog from "../../components/ui/ReasonDialog";


const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  approved:       { bg: "#16A34A15", text: "#16A34A" },
  pending_review: { bg: "#FEF3C7",   text: "#D97706" },
  in_discussion:  { bg: "#EFF6FF",   text: "#2563EB" },
  declined:       { bg: "#FEF2F2",   text: "#DC2626" },
};

const QUOTE_LABEL: Record<string, string> = {
  "2h": "Within 2 hours", "24h": "Within 24 hours", "48h": "Within 48 hours", "3-5d": "3–5 business days",
};

function ApplicationsView() {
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


// ── Profile change requests ────────────────────────────────────────
const CR_STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  pending:  { bg: "#FEF3C7",   text: "#D97706" },
  approved: { bg: "#16A34A15", text: "#16A34A" },
  rejected: { bg: "#FEF2F2",   text: "#DC2626" },
};

const CR_LABELS: Record<string, string> = {
  contactName: "Contact name", contactRole: "Contact role", email: "Email", phone: "Phone",
  country: "Country", specialties: "Specialties", capacityNote: "Capacity note",
  payoutDetailsReady: "Payout details ready", note: "Provider's note",
};
// Applied to the provider record on approval; the rest stay on the request only.
const CR_APPLIED = new Set(["contactName", "contactRole", "email", "phone", "country", "specialties", "payoutDetailsReady"]);

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

function ProfileChangesView() {
  const [status, setStatus] = useState("pending");
  const { data, loading, error, refetch } = useApi<{ items: any[]; notInstalled?: boolean }>(
    `/admin/provider-applications/change-requests?status=${status}`,
  );
  const [approveTarget, setApproveTarget] = useState<any>(null);
  const [rejectTarget, setRejectTarget]   = useState<any>(null);
  const [busy, setBusy]                   = useState(false);
  const [actionError, setActionError]     = useState<string | null>(null);

  const items = data?.items ?? [];

  const describe = (res: { status: number; code?: string; error?: string }) => {
    if (res.code === "MIGRATION_REQUIRED") return MIGRATION_MSG;
    if (res.status === 409) return "This request has already been decided.";
    return res.error ?? "Action failed.";
  };

  const approve = async () => {
    if (!approveTarget || busy) return;
    setBusy(true); setActionError(null);
    const res = await apiCallCoded("PUT", `/admin/provider-applications/change-requests/${approveTarget.id}/approve`, {});
    setBusy(false);
    if (res.ok) { setApproveTarget(null); refetch(); } else { setActionError(describe(res)); if (res.status === 409) refetch(); }
  };

  const reject = async (reason: string) => {
    if (!rejectTarget) return;
    setActionError(null);
    const res = await apiCallCoded("PUT", `/admin/provider-applications/change-requests/${rejectTarget.id}/reject`, reason ? { reason } : {});
    if (res.ok) { setRejectTarget(null); refetch(); } else { setActionError(describe(res)); setRejectTarget(null); if (res.status === 409) refetch(); }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
        <p className="text-sm" style={{ color: "#9CA3AF" }}>{loading ? "Loading…" : `${items.length} request${items.length === 1 ? "" : "s"}`}</p>
        <div className="flex items-center gap-2">
          <label htmlFor="cr-status" className="text-xs font-semibold" style={{ color: "#6B7280" }}>Status</label>
          <select id="cr-status" value={status} onChange={(e) => setStatus(e.target.value)}
            className="text-sm border rounded-lg px-3 py-2 outline-none bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="">All</option>
          </select>
        </div>
      </div>

      {data?.notInstalled && (
        <div role="status" className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF3C7", color: "#92400E", border: "1px solid #FDE68A" }}>{MIGRATION_MSG}</div>
      )}
      {(error || actionError) && (
        <div role="alert" className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
          {actionError ?? "Could not load change requests."}
        </div>
      )}

      <div className="space-y-4">
        {!loading && items.length === 0 && !data?.notInstalled && (
          <div className="bg-white rounded-2xl border p-8 text-center text-sm" style={{ borderColor: "#E8EAED", color: "#9CA3AF" }}>
            No {status || ""} profile change requests.
          </div>
        )}
        {items.map((r) => {
          const sc = CR_STATUS_COLORS[r.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
          return (
            <div key={r.id} className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
              <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                <div className="min-w-0">
                  <p className="font-bold break-words" style={{ color: "#0C1B33" }}>{r.providerName ?? "Unknown provider"}</p>
                  <p className="text-xs" style={{ color: "#9CA3AF" }}>Requested {r.createdAt ? new Date(r.createdAt).toLocaleString() : "—"}</p>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>{r.status}</span>
              </div>
              <div className="rounded-xl border overflow-x-auto" style={{ borderColor: "#F3F4F6" }}>
                <table className="w-full text-xs min-w-[420px]">
                  <thead>
                    <tr style={{ background: "#F8F9FB" }}>
                      {["Field", "Current", "Requested"].map((h) => (
                        <th key={h} className="text-left px-3 py-2 font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(r.changes ?? {}).map(([k, v]) => (
                      <tr key={k} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                        <td className="px-3 py-2 font-semibold" style={{ color: "#374151" }}>
                          {CR_LABELS[k] ?? k}
                          {!CR_APPLIED.has(k) && <span className="block font-normal" style={{ color: "#9CA3AF" }}>kept on the request only</span>}
                        </td>
                        <td className="px-3 py-2 break-words" style={{ color: "#9CA3AF", textDecoration: CR_APPLIED.has(k) ? "line-through" : "none" }}>
                          {CR_APPLIED.has(k) ? fmtVal(r.current?.[k]) : "—"}
                        </td>
                        <td className="px-3 py-2 break-words font-semibold" style={{ color: "#0C1B33" }}>{fmtVal(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {r.adminNotes && (
                <p className="text-xs mt-3 p-3 rounded-lg" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                  <span className="font-semibold" style={{ color: "#374151" }}>Admin note: </span>{r.adminNotes}
                </p>
              )}
              {r.status === "pending" && (
                <div className="flex gap-2 justify-end mt-4">
                  <button onClick={() => { setActionError(null); setRejectTarget(r); }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold" style={{ background: "#FEF2F2", color: "#DC2626" }}>
                    <XCircle size={12} /> Reject
                  </button>
                  <button onClick={() => { setActionError(null); setApproveTarget(r); }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold" style={{ background: "#16A34A", color: "white" }}>
                    <CheckCircle2 size={12} /> Approve
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <AppModal open={!!approveTarget} onClose={() => { if (!busy) setApproveTarget(null); }} size="sm" busy={busy}
        title="Approve profile changes?"
        description={`These changes will be applied to ${approveTarget?.providerName ?? "the provider"}'s profile.`}
        footer={({ requestClose }) => (
          <div className="flex flex-wrap justify-end gap-2">
            <button onClick={requestClose} disabled={busy} className="px-5 py-2 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button onClick={approve} disabled={busy} className="px-5 py-2 rounded-lg text-sm font-semibold"
              style={{ background: busy ? "#9CA3AF" : "#16A34A", color: "white" }}>{busy ? "Approving…" : "Approve"}</button>
          </div>
        )}>
        {actionError && <div role="alert" className="p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>{actionError}</div>}
      </AppModal>

      <ReasonDialog open={!!rejectTarget} onClose={() => setRejectTarget(null)}
        title="Reject profile changes?" message={`The provider will see ${rejectTarget?.providerName ? "your note on their request" : "your note"}.`}
        label="Reason" placeholder="Why are these changes not accepted?" maxLength={1000}
        confirmLabel="Reject" destructive onConfirm={reject} />
    </div>
  );
}

export default function AdminProviderApplications() {
  const [view, setView] = useState<"applications" | "changes">("applications");
  return (
    <div className="max-w-7xl mx-auto">
      <div role="tablist" aria-label="Provider admin sections" className="flex gap-1 border-b mb-5" style={{ borderColor: "#E8EAED" }}>
        {([["applications", "Applications"], ["changes", "Profile changes"]] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className="px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px"
            style={{ borderBottomColor: view === id ? "#C9A84C" : "transparent", color: view === id ? "#0C1B33" : "#9CA3AF" }}>
            {label}
          </button>
        ))}
      </div>
      {view === "applications" ? <ApplicationsView /> : (
        <>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Profile changes</h2>
          <p className="text-sm mb-4" style={{ color: "#9CA3AF" }}>Edits requested by verified providers, awaiting review.</p>
          <ProfileChangesView />
        </>
      )}
    </div>
  );
}
