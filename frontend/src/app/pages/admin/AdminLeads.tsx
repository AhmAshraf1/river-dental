import { useState } from "react";
import { useSearchParams } from "react-router";
import { Search, ChevronDown, Eye, CheckCircle2, XCircle, Clock, Download } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { apiCallCoded } from "../../../lib/apiCode";
import AppModal from "../../components/ui/AppModal";
import { toCsv, downloadCsv, localDateStamp, type CsvColumn } from "../../../lib/csv";

const LEAD_EXPORT_COLUMNS: CsvColumn[] = [
  { key: "first_name",         label: "First Name"  },
  { key: "last_name",          label: "Last Name"   },
  { key: "email",              label: "Email"       },
  { key: "type",               label: "Type"        },
  { key: "country",            label: "Country"     },
  { key: "procedure_interest", label: "Procedure"   },
  { key: "experience",         label: "Experience"  },
  { key: "destination",        label: "Destination" },
  { key: "funded",             label: "Funding"     },
  { key: "rep_code",           label: "Rep Code"    },
  { key: "applied_at",         label: "Applied At"  },
  { key: "status",             label: "Status"      },
  { key: "additional_notes",   label: "Notes"       },
];

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  approved:       { bg: "#16A34A15", text: "#16A34A" },
  pending_review: { bg: "#FEF3C7",   text: "#D97706" },
  in_discussion:  { bg: "#EFF6FF",   text: "#2563EB" },
  waitlisted:     { bg: "#F3F4F6",   text: "#6B7280" },
  declined:       { bg: "#FEF2F2",   text: "#DC2626" },
};

const LEAD_STATUSES = ["pending_review", "approved", "in_discussion", "waitlisted", "declined"];
const BULK_STATUSES = LEAD_STATUSES.filter((s) => s !== "approved");
const BULK_LIMIT = 100;
const label = (s: string) => s.replace(/_/g, " ");

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  dentist: { bg: "#0E749015", text: "#0E7490" },
  dso:     { bg: "#7C3AED15", text: "#7C3AED" },
};

export default function AdminLeads() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlStatus = searchParams.get("status") ?? "";
  const statusFilter = LEAD_STATUSES.includes(urlStatus) ? urlStatus : "";
  const [checked,   setChecked  ] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState(BULK_STATUSES[0]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [bulkBusy,  setBulkBusy ] = useState(false);
  const [bulkMsg,   setBulkMsg  ] = useState<{ ok: boolean; text: string } | null>(null);
  const [search,    setSearch   ] = useState("");
  const [selected,  setSelected ] = useState<string | null>(null);
  const [updating,  setUpdating ] = useState<string | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg,  setBookingMsg ] = useState<{ ok: boolean; text: string } | null>(null);

  const { data: leads, loading, refetch } = useApi<any[]>("/admin/leads");

  const setStatusFilter = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set("status", value); else next.delete("status");
    setSearchParams(next, { replace: true });
    setChecked(new Set());
  };

  const filtered = (leads ?? []).filter((l) => {
    if (statusFilter && l.status !== statusFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      `${l.first_name} ${l.last_name}`.toLowerCase().includes(q) ||
      l.email?.toLowerCase().includes(q)
    );
  });

  const allChecked = filtered.length > 0 && filtered.every((l) => checked.has(l.id));
  const toggleAll = () => setChecked(allChecked ? new Set() : new Set(filtered.map((l) => l.id)));
  const toggleOne = (id: string) => setChecked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  // Only rows still visible under the current filter/search count as selected.
  const checkedRows = filtered.filter((l) => checked.has(l.id));
  const overLimit = checkedRows.length > BULK_LIMIT;

  const applyBulk = async () => {
    if (bulkBusy || checkedRows.length === 0 || overLimit) return;
    setBulkBusy(true);
    const res = await apiCallCoded<{ updated: number; skipped?: number }>("PUT", "/admin/leads/bulk-status", {
      ids: checkedRows.map((l) => l.id), status: bulkStatus,
    });
    setBulkBusy(false);
    setConfirmOpen(false);
    if (res.ok) {
      const skipped = res.data?.skipped ?? 0;
      setBulkMsg({ ok: true, text: `Updated ${res.data?.updated ?? checkedRows.length} lead(s) to ${label(bulkStatus)}.`
        + (skipped ? ` ${skipped} approved lead(s) were left unchanged; change those one at a time.` : "") });
      setChecked(new Set());
      refetch();
    } else {
      setBulkMsg({ ok: false, text: res.error ?? "Could not update the selected leads." });
    }
  };

  const selectedLead = (leads ?? []).find((l) => l.id === selected);

  const updateStatus = async (id: string, status: string) => {
    setUpdating(id);
    const res = await apiCall("PUT", `/admin/leads/${id}/status`, { status });
    if (res.ok) refetch();
    setUpdating(null);
  };

  const createBooking = async (id: string) => {
    if (bookingBusy) return;
    setBookingBusy(true);
    setBookingMsg(null);
    const res = await apiCallCoded("POST", `/admin/leads/${id}/booking`);
    setBookingBusy(false);
    if (res.ok) { setBookingMsg({ ok: true, text: "Booking created." }); return; }
    const code = res.code;
    if (code === "NO_ACCOUNT") setBookingMsg({ ok: true, text: "No account uses this email yet. Once they sign up with it, use Create booking again." });
    else if (code === "EXISTS") setBookingMsg({ ok: true, text: "Booking already exists." });
    else if (code === "NOT_APPROVED") setBookingMsg({ ok: false, text: "Approve the lead first." });
    else setBookingMsg({ ok: false, text: res.error ?? "Could not create the booking." });
  };

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading leads…</div>;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Lead Management</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>{filtered.length} of {(leads ?? []).length} applications</p>
        </div>
        <button
          type="button"
          disabled={filtered.length === 0}
          onClick={() => downloadCsv(`river-dental-training-leads-${localDateStamp()}.csv`, toCsv(filtered, LEAD_EXPORT_COLUMNS))}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "#0C1B3315", color: "#0C1B33" }}>
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl border p-4 mb-5 flex flex-wrap gap-3 items-center" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2 flex-1 min-w-48 border rounded-lg px-3 py-2" style={{ borderColor: "#E8EAED" }}>
          <Search size={14} style={{ color: "#9CA3AF" }} />
          <input type="search" aria-label="Search leads by name or email" className="flex-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C] focus-visible:ring-offset-2 rounded" placeholder="Search name or email…"
            value={search} onChange={(e) => setSearch(e.target.value)} style={{ color: "#0C1B33" }} />
        </div>
        <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 text-sm capitalize min-h-10 lg:min-h-0" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((st) => <option key={st} value={st}>{label(st)}</option>)}
        </select>
      </div>

      {bulkMsg && (
        <p role="status" className="text-xs p-3 rounded-lg mb-4" style={{ background: bulkMsg.ok ? "#F0FDF4" : "#FEF2F2", color: bulkMsg.ok ? "#15803D" : "#DC2626" }}>
          {bulkMsg.text}
        </p>
      )}

      {checkedRows.length > 0 && (
        <div className="rounded-xl border p-3 mb-5 flex flex-wrap items-center gap-3" style={{ borderColor: "#C9A84C", background: "#FFFDF5" }}>
          <span className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{checkedRows.length} selected</span>
          <select aria-label="Bulk status" value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}
            className="border rounded-lg px-3 py-1.5 text-sm capitalize min-h-10 lg:min-h-0" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
            {BULK_STATUSES.map((st) => <option key={st} value={st}>{label(st)}</option>)}
          </select>
          <button type="button" disabled={overLimit} onClick={() => setConfirmOpen(true)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-10 lg:min-h-0 disabled:opacity-40" style={{ background: "#0C1B33", color: "white" }}>
            Apply
          </button>
          <button type="button"
            onClick={() => downloadCsv(`river-dental-training-leads-selected-${localDateStamp()}.csv`, toCsv(checkedRows, LEAD_EXPORT_COLUMNS))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold min-h-10 lg:min-h-0" style={{ background: "#0C1B3315", color: "#0C1B33" }}>
            <Download size={13} /> Export selected
          </button>
          <button type="button" onClick={() => setChecked(new Set())} className="text-xs px-2 min-h-10 lg:min-h-0" style={{ color: "#6B7280" }}>Clear</button>
          <span className="text-xs w-full" style={{ color: overLimit ? "#DC2626" : "#9CA3AF" }}>
            {overLimit ? `Bulk updates are limited to ${BULK_LIMIT} leads at a time.` : "Approved leads are skipped. To approve or un-approve a lead, open it and change its status there."}
          </span>
        </div>
      )}

      <AppModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Update selected leads?"
        size="sm"
        busy={bulkBusy}
        footer={({ requestClose }) => (
          <div className="flex justify-end gap-2">
            <button type="button" onClick={requestClose} disabled={bulkBusy} className="px-4 py-2 rounded-lg text-sm font-semibold border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button type="button" onClick={applyBulk} disabled={bulkBusy} className="px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: "#C9A84C", color: "#0C1B33" }}>
              {bulkBusy ? "Updating…" : "Confirm"}
            </button>
          </div>
        )}>
        <p className="text-sm" style={{ color: "#374151" }}>
          Set {checkedRows.length} lead(s) to <strong className="capitalize">{label(bulkStatus)}</strong>?
        </p>
      </AppModal>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Table */}
        <div className="flex-1 min-w-0 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  <th className="px-4 py-3 w-10">
                    <input type="checkbox" aria-label="Select all filtered leads" checked={allChecked} onChange={toggleAll} disabled={filtered.length === 0} />
                  </th>
                  {["Name", "Type", "Procedure", "Destination", "Applied", "Status", "Action"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((l: any) => {
                  const sc = STATUS_COLORS[l.status] ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  const tc = TYPE_COLORS[l.type]     ?? { bg: "#F3F4F6", text: "#9CA3AF" };
                  return (
                    <tr key={l.id} className="border-t cursor-pointer transition-colors"
                      style={{ borderColor: "#F3F4F6", background: selected === l.id ? "#FFFDF5" : "white" }}
                      onClick={() => { setSelected(selected === l.id ? null : l.id); setBookingMsg(null); }}>
                      <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" aria-label={`Select ${l.first_name} ${l.last_name}`} checked={checked.has(l.id)} onChange={() => toggleOne(l.id)} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold" style={{ color: "#0C1B33" }}>{l.first_name} {l.last_name}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{l.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: tc.bg, color: tc.text }}>{l.type}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{l.procedure_interest}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{l.destination ?? "—"}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>
                        {l.applied_at ? new Date(l.applied_at).toLocaleDateString() : "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>
                          {l.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button type="button" aria-label="View lead details" className="text-xs px-2 py-1 rounded-lg font-semibold focus-visible:ring-2 focus-visible:ring-[#C9A84C] focus-visible:ring-offset-2" style={{ background: "#0C1B3315", color: "#0C1B33" }}>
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
          <div className="w-full lg:w-72 flex-shrink-0 bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Lead Detail</p>
            <p className="text-base font-bold mb-0.5" style={{ color: "#0C1B33" }}>{selectedLead.first_name} {selectedLead.last_name}</p>
            <p className="text-xs mb-4 break-all" style={{ color: "#9CA3AF" }} title={selectedLead.email}>{selectedLead.email}</p>
            {[
              { label: "Type",        val: selectedLead.type           },
              { label: "Country",     val: selectedLead.country        },
              { label: "Procedure",   val: selectedLead.procedure_interest },
              { label: "Experience",  val: selectedLead.experience     },
              { label: "Destination", val: selectedLead.destination    },
              { label: "Funding",     val: selectedLead.funded         },
              { label: "Rep Code",    val: selectedLead.rep_code       },
              { label: "Terms accepted", val: selectedLead.terms_accepted_at ? `${new Date(selectedLead.terms_accepted_at).toLocaleDateString()} (v${selectedLead.terms_version})` : "—" },
            ].map((r) => (
              <div key={r.label} className="flex justify-between py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                <span className="text-right break-words min-w-0" style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val ?? "—"}</span>
              </div>
            ))}
            {selectedLead.additional_notes && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                <p className="font-semibold mb-1" style={{ color: "#374151" }}>Notes</p>
                {selectedLead.additional_notes}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              <button
                disabled={updating === selectedLead.id}
                onClick={() => updateStatus(selectedLead.id, "approved")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#16A34A", color: "white" }}>
                <CheckCircle2 size={12} /> Approve
              </button>
              <button
                disabled={updating === selectedLead.id}
                onClick={() => updateStatus(selectedLead.id, "in_discussion")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#FEF3C7", color: "#D97706" }}>
                <Clock size={12} /> In Discussion
              </button>
              <button
                disabled={updating === selectedLead.id}
                onClick={() => updateStatus(selectedLead.id, "declined")}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                style={{ background: "#FEF2F2", color: "#DC2626" }}>
                <XCircle size={12} /> Decline
              </button>
              {selectedLead.status === "approved" && (
                <button
                  type="button"
                  disabled={bookingBusy}
                  onClick={() => createBooking(selectedLead.id)}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full disabled:opacity-50"
                  style={{ background: "#C9A84C", color: "#0C1B33" }}>
                  {bookingBusy ? "Creating…" : "Create booking"}
                </button>
              )}
              {bookingMsg && (
                <p role="status" className="text-xs p-2 rounded-lg" style={{ background: bookingMsg.ok ? "#F0FDF4" : "#FEF2F2", color: bookingMsg.ok ? "#15803D" : "#DC2626" }}>
                  {bookingMsg.text}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}