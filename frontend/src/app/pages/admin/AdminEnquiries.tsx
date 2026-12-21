import { useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { apiCallCoded, MIGRATION_MSG } from "../../../lib/apiCode";
import { toCsv, downloadCsv, localDateStamp, type CsvColumn } from "../../../lib/csv";

type Kind = "dso" | "contact";
const STATUSES = ["new", "contacted", "closed"] as const;
const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  new:       { bg: "#FEF3C7", text: "#D97706" },
  contacted: { bg: "#EFF6FF", text: "#2563EB" },
  closed:    { bg: "#F3F4F6", text: "#6B7280" },
};

const DSO_COLS: CsvColumn[] = [
  { key: "orgName", label: "Organisation" }, { key: "contactName", label: "Contact" }, { key: "contactRole", label: "Role" },
  { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "locationCount", label: "Locations" },
  { key: "associateCount", label: "Associates" }, { key: "specialtyFocus", label: "Specialty focus" }, { key: "timeline", label: "Timeline" },
  { key: "budget", label: "Budget" }, { key: "preferredDestination", label: "Destination" }, { key: "additionalNotes", label: "Notes" },
  { key: "status", label: "Status" }, { key: "adminNotes", label: "Admin notes" }, { key: "createdAt", label: "Received" },
];
const CONTACT_COLS: CsvColumn[] = [
  { key: "name", label: "Name" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "subject", label: "Subject" },
  { key: "message", label: "Message" }, { key: "status", label: "Status" }, { key: "adminNotes", label: "Admin notes" }, { key: "createdAt", label: "Received" },
];

interface Resp { items: any[]; notInstalled?: boolean }

function Row({ k, v }: { k: string; v: unknown }) {
  if (v === null || v === undefined || v === "") return null;
  return (
    <div className="flex flex-col sm:flex-row sm:gap-3 py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
      <span className="sm:w-40 shrink-0" style={{ color: "#9CA3AF" }}>{k}</span>
      <span className="break-words min-w-0 whitespace-pre-wrap" style={{ color: "#0C1B33" }}>{String(v)}</span>
    </div>
  );
}

function Item({ kind, item, onSaved }: { kind: Kind; item: any; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string>(item.status);
  const [notes, setNotes] = useState<string>(item.adminNotes ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const sc = STATUS_COLORS[item.status] ?? STATUS_COLORS.closed;
  const title = kind === "dso" ? item.orgName : item.subject || item.name;
  const sub = kind === "dso" ? `${item.contactName ?? ""}${item.contactRole ? ` (${item.contactRole})` : ""} · ${item.email ?? ""}` : `${item.name ?? ""} · ${item.email ?? ""}`;
  const dirty = status !== item.status || notes !== (item.adminNotes ?? "");

  const save = async () => {
    if (saving) return;
    setSaving(true); setMsg(null);
    const res = await apiCallCoded("PUT", `/admin/enquiries/${kind}/${item.id}`, { status, adminNotes: notes });
    setSaving(false);
    if (!res.ok) { setMsg({ ok: false, text: res.code === "MIGRATION_REQUIRED" ? MIGRATION_MSG : res.error ?? "Could not save." }); return; }
    setMsg({ ok: true, text: "Saved." });
    onSaved();
  };

  const idp = `enq-${kind}-${item.id}`;
  return (
    <div className="bg-white rounded-xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 text-left px-4 py-3 min-h-10">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm truncate" style={{ color: "#0C1B33" }}>{title}</p>
          <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{sub}</p>
        </div>
        <span className="hidden sm:inline text-xs" style={{ color: "#9CA3AF" }}>{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : ""}</span>
        <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>{item.status}</span>
        <ChevronDown size={16} style={{ color: "#9CA3AF", transform: open ? "rotate(180deg)" : undefined }} />
      </button>
      {open && (
        <div className="px-4 pb-4 border-t" style={{ borderColor: "#F3F4F6" }}>
          <div className="py-2">
            {kind === "dso" ? (
              <>
                <Row k="Organisation" v={item.orgName} /><Row k="Contact" v={item.contactName} /><Row k="Role" v={item.contactRole} />
                <Row k="Email" v={item.email} /><Row k="Phone" v={item.phone} /><Row k="Locations" v={item.locationCount} />
                <Row k="Associates" v={item.associateCount} /><Row k="Specialty focus" v={item.specialtyFocus} /><Row k="Timeline" v={item.timeline} />
                <Row k="Budget" v={item.budget} /><Row k="Preferred destination" v={item.preferredDestination} /><Row k="Additional notes" v={item.additionalNotes} />
                <Row k="Terms accepted" v={item.termsAcceptedAt ? `${new Date(item.termsAcceptedAt).toLocaleDateString()} (v${item.termsVersion})` : null} />
              </>
            ) : (
              <>
                <Row k="Name" v={item.name} /><Row k="Email" v={item.email} /><Row k="Phone" v={item.phone} /><Row k="Subject" v={item.subject} />
                <Row k="Message" v={item.message} /><Row k="User ID" v={item.userId} /><Row k="Booking ID" v={item.bookingId} />
              </>
            )}
            <Row k="Received" v={item.createdAt ? new Date(item.createdAt).toLocaleString() : ""} />
          </div>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr] mt-2">
            <div>
              <label htmlFor={`${idp}-status`} className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: "#6B7280" }}>Status</label>
              <select id={`${idp}-status`} value={status} onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2.5 min-h-10 lg:min-h-0 text-sm rounded-lg border bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`${idp}-notes`} className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: "#6B7280" }}>Admin notes</label>
              <textarea id={`${idp}-notes`} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000}
                className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]" style={{ borderColor: "#E8EAED", color: "#0C1B33", resize: "vertical" }} />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-3">
            <button type="button" onClick={save} disabled={saving || !dirty}
              className="px-4 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: "#C9A84C", color: "#0C1B33" }}>
              {saving ? "Saving…" : "Save"}
            </button>
            {msg && <p role="status" className="text-xs" style={{ color: msg.ok ? "#15803D" : "#DC2626" }}>{msg.text}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({ kind, filter, onChanged }: { kind: Kind; filter: string; onChanged: () => void }) {
  const qs = filter ? `?status=${filter}` : "";
  const { data, loading, error, refetch } = useApi<Resp>(`/admin/enquiries/${kind}${qs}`);
  const items = data?.items ?? [];

  const exportCsv = () =>
    downloadCsv(`river-dental-training-${kind === "dso" ? "dso-consultations" : "contact-messages"}-${localDateStamp()}.csv`,
      toCsv(items, kind === "dso" ? DSO_COLS : CONTACT_COLS));

  return (
    <div>
      {data?.notInstalled && (
        <div role="alert" className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF3C7", color: "#92400E" }}>{MIGRATION_MSG}</div>
      )}
      <div className="flex justify-end mb-3">
        <button type="button" disabled={items.length === 0} onClick={exportCsv}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg min-h-10 lg:min-h-0 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "#0C1B3315", color: "#0C1B33" }}>
          <Download size={13} /> Export CSV
        </button>
      </div>
      {loading && !data ? (
        <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading…</div>
      ) : error ? (
        <div className="p-10 text-center text-sm" style={{ color: "#DC2626" }}>Could not load enquiries ({error}).</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border p-10 text-center text-sm" style={{ borderColor: "#E8EAED", color: "#9CA3AF" }}>No enquiries found.</div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((it) => <Item key={`${it.id}-${it.status}-${it.adminNotes ?? ""}`} kind={kind} item={it} onSaved={() => { refetch(); onChanged(); }} />)}
        </div>
      )}
    </div>
  );
}

export default function AdminEnquiries() {
  const [tab, setTab] = useState<Kind>("dso");
  const [filter, setFilter] = useState("");
  // Unfiltered "new" counts for the tab labels
  const dsoNew = useApi<Resp>("/admin/enquiries/dso?status=new");
  const contactNew = useApi<Resp>("/admin/enquiries/contact?status=new");
  const n = (r: Resp | null) => (r?.items?.length ?? 0);

  const tabBtn = (k: Kind, label: string, count: number) => (
    <button type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
      className="px-4 py-2 min-h-10 lg:min-h-0 text-sm font-semibold rounded-lg"
      style={{ background: tab === k ? "#0C1B33" : "white", color: tab === k ? "white" : "#6B7280", border: "1px solid #E8EAED" }}>
      {label}{count > 0 && <span className="ml-2 text-xs px-1.5 py-0.5 rounded-full" style={{ background: "#C9A84C", color: "#0C1B33" }}>{count} new</span>}
    </button>
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Enquiries</h1>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>DSO consultation requests and contact messages.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div role="tablist" aria-label="Enquiry type" className="flex flex-wrap gap-2">
          {tabBtn("dso", "DSO consultations", n(dsoNew.data))}
          {tabBtn("contact", "Contact messages", n(contactNew.data))}
        </div>
        <div className="ml-auto">
          <label htmlFor="enq-status" className="sr-only">Filter by status</label>
          <select id="enq-status" value={filter} onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 min-h-10 lg:min-h-0 text-sm rounded-lg border bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
      </div>
      <Panel key={`${tab}-${filter}`} kind={tab} filter={filter} onChanged={() => { dsoNew.refetch(); contactNew.refetch(); }} />
    </div>
  );
}
