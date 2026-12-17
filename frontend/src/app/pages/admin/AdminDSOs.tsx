import { useState } from "react";
import { Plus, Pencil, Trash2, UserPlus, X } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { usePrograms } from "../../../hooks/usePrograms";
import { apiCallCoded, MIGRATION_MSG, type CodedResult } from "../../../lib/apiCode";
import AppModal from "../../components/ui/AppModal";
import ReasonDialog from "../../components/ui/ReasonDialog";

interface Dso {
  id: string; name: string; contactName: string | null; contactRole: string | null; email: string | null; phone: string | null;
  locationCount: number | null; associateCount: string | null; ownerId: string | null; ownerEmail: string | null; cohortCount: number; createdAt: string;
}
interface Member { id: string; userId: string | null; name: string; email: string | null; bookingId: string | null; status: string | null; casesCompleted: number | null; completion: string | null }
interface Cohort { id: string; programId: string | null; programTitle: string; destination: string | null; dates: string | null; createdAt: string; members: Member[] }
interface AssocReq {
  id: string; dsoId: string; dsoName: string; cohortId: string | null; cohortTitle: string | null;
  associates: { name: string; email: string }[]; note: string | null; status: string; adminNotes: string | null; createdAt: string; decidedAt: string | null;
}

const inputCls = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
const inputSty = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };
const labelCls = "block text-xs font-semibold mb-1.5 uppercase tracking-wide";
const labelSty = { color: "#6B7280" };
const btnSm = "text-xs px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg font-semibold inline-flex items-center gap-1";

const CODE_MSG: Record<string, string> = {
  OWNER_NOT_DSO: "That account does not have the DSO role.",
  USER_NOT_FOUND: "No account uses that email.",
  OWNER_TAKEN: "That account already owns another DSO.",
  NOT_DENTIST: "That account is not a dentist account.",
  ALREADY_MEMBER: "That person is already in this cohort.",
  NO_COHORT: "Choose a cohort first.",
  COHORT_MISMATCH: "That cohort does not belong to this DSO.",
  MIGRATION_REQUIRED: MIGRATION_MSG,
};
const errMsg = (r: CodedResult) => (r.code && CODE_MSG[r.code]) || r.error || "Something went wrong.";

function Field({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls} style={labelSty}>{label}</label>
      {children}
      {hint && <p className="text-xs mt-1" style={{ color: "#9CA3AF" }}>{hint}</p>}
    </div>
  );
}

function Footer({ requestClose, onSave, busy, label = "Save", destructive }: { requestClose: () => void; onSave: () => void; busy: boolean; label?: string; destructive?: boolean }) {
  return (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
      <button type="button" onClick={requestClose} disabled={busy} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
      <button type="button" onClick={onSave} disabled={busy} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold disabled:opacity-50"
        style={{ background: destructive ? "#DC2626" : "#C9A84C", color: destructive ? "white" : "#0C1B33" }}>{busy ? "Working…" : label}</button>
    </div>
  );
}

/* ───────────────────────── DSO form ───────────────────────── */
const EMPTY_DSO = { name: "", contactName: "", contactRole: "", email: "", phone: "", locationCount: "", associateCount: "", ownerEmail: "" };

function DsoFormModal({ dso, open, onClose, onSaved }: { dso: Dso | null; open: boolean; onClose: () => void; onSaved: (id?: string) => void }) {
  const initial = dso ? {
    name: dso.name, contactName: dso.contactName ?? "", contactRole: dso.contactRole ?? "", email: dso.email ?? "", phone: dso.phone ?? "",
    locationCount: dso.locationCount != null ? String(dso.locationCount) : "", associateCount: dso.associateCount != null ? String(dso.associateCount) : "",
    ownerEmail: dso.ownerEmail ?? "",
  } : EMPTY_DSO;
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setF(initial); setErr(null); } }
  const set = (k: keyof typeof EMPTY_DSO, v: string) => setF((p) => ({ ...p, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  const save = async () => {
    if (busy) return;
    if (!f.name.trim()) { setErr("Name is required."); return; }
    // On edit, an emptied field is sent as "" / null so the server clears it; on create it is omitted.
    const empty = dso ? "" : undefined;
    const lc = f.locationCount.trim() === "" ? (dso ? null : undefined) : Number(f.locationCount);
    if (lc != null && (!Number.isInteger(lc) || lc < 0)) { setErr("Locations must be a whole number."); return; }
    // associate_count is free text in the schema (e.g. "10-20" from consultation forms).
    if (f.associateCount.trim().length > 20) { setErr("Associates must be at most 20 characters."); return; }
    const body: Record<string, unknown> = {
      name: f.name.trim(), contactName: f.contactName.trim() || empty, contactRole: f.contactRole.trim() || empty,
      email: f.email.trim() || empty, phone: f.phone.trim() || empty, locationCount: lc, associateCount: f.associateCount.trim() || empty,
    };
    if (dso) body.ownerEmail = f.ownerEmail.trim(); // "" unlinks
    else if (f.ownerEmail.trim()) body.ownerEmail = f.ownerEmail.trim();
    setBusy(true); setErr(null);
    const res = dso ? await apiCallCoded("PUT", `/admin/dsos/${dso.id}`, body) : await apiCallCoded("POST", "/admin/dsos", body);
    setBusy(false);
    if (!res.ok) { setErr(errMsg(res)); return; }
    onSaved(res.data?.id ?? dso?.id);
    onClose();
  };

  return (
    <AppModal open={open} onClose={onClose} busy={busy} dirty={dirty} title={dso ? "Edit DSO" : "New DSO"}
      footer={({ requestClose }) => <Footer requestClose={requestClose} onSave={save} busy={busy} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field id="dso-name" label="Name *"><input id="dso-name" className={inputCls} style={inputSty} value={f.name} onChange={(e) => set("name", e.target.value)} /></Field></div>
        <Field id="dso-cname" label="Contact name"><input id="dso-cname" className={inputCls} style={inputSty} value={f.contactName} onChange={(e) => set("contactName", e.target.value)} /></Field>
        <Field id="dso-crole" label="Contact role"><input id="dso-crole" className={inputCls} style={inputSty} value={f.contactRole} onChange={(e) => set("contactRole", e.target.value)} /></Field>
        <Field id="dso-email" label="Email"><input id="dso-email" type="email" className={inputCls} style={inputSty} value={f.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <Field id="dso-phone" label="Phone"><input id="dso-phone" type="tel" className={inputCls} style={inputSty} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
        <Field id="dso-loc" label="Locations"><input id="dso-loc" type="number" min={0} className={inputCls} style={inputSty} value={f.locationCount} onChange={(e) => set("locationCount", e.target.value)} /></Field>
        <Field id="dso-assoc" label="Associates"><input id="dso-assoc" maxLength={20} placeholder="e.g. 12 or 10-20" className={inputCls} style={inputSty} value={f.associateCount} onChange={(e) => set("associateCount", e.target.value)} /></Field>
        <div className="sm:col-span-2">
          <Field id="dso-owner" label="Owner email" hint="Must be an existing account with the DSO role."><input id="dso-owner" type="email" className={inputCls} style={inputSty} value={f.ownerEmail} onChange={(e) => set("ownerEmail", e.target.value)} /></Field>
        </div>
      </div>
      {err && <p role="alert" className="text-sm mt-4" style={{ color: "#DC2626" }}>{err}</p>}
    </AppModal>
  );
}

/* ───────────────────────── Cohort form ───────────────────────── */
function CohortFormModal({ dsoId, cohort, open, onClose, onSaved }: { dsoId: string; cohort: Cohort | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const { programs } = usePrograms();
  const initial = { programId: cohort?.programId ?? "", programTitle: cohort?.programTitle ?? "", destination: cohort?.destination ?? "", dates: cohort?.dates ?? "" };
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) { setF(initial); setErr(null); } }
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);

  const pickProgram = (id: string) => {
    const p = programs.find((x) => x.id === id);
    setF((prev) => p ? { programId: id, programTitle: p.title, destination: p.destination || prev.destination, dates: p.nextDate || prev.dates } : { ...prev, programId: "" });
  };

  const save = async () => {
    if (busy) return;
    if (!f.programTitle.trim()) { setErr("Program title is required."); return; }
    const body = { programTitle: f.programTitle.trim(), destination: f.destination.trim() || undefined, dates: f.dates.trim() || undefined, programId: f.programId || undefined };
    setBusy(true); setErr(null);
    const res = cohort ? await apiCallCoded("PUT", `/admin/cohorts/${cohort.id}`, body) : await apiCallCoded("POST", `/admin/dsos/${dsoId}/cohorts`, body);
    setBusy(false);
    if (!res.ok) { setErr(errMsg(res)); return; }
    onSaved(); onClose();
  };

  return (
    <AppModal open={open} onClose={onClose} busy={busy} dirty={dirty} size="sm" title={cohort ? "Edit cohort" : "New cohort"}
      footer={({ requestClose }) => <Footer requestClose={requestClose} onSave={save} busy={busy} />}>
      <div className="grid gap-4">
        <Field id="coh-prog" label="Program (optional)">
          <select id="coh-prog" className={inputCls} style={inputSty} value={f.programId} onChange={(e) => pickProgram(e.target.value)}>
            <option value="">Custom / not linked</option>
            {programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field id="coh-title" label="Program title *"><input id="coh-title" className={inputCls} style={inputSty} value={f.programTitle} onChange={(e) => setF({ ...f, programTitle: e.target.value })} /></Field>
        <Field id="coh-dest" label="Destination"><input id="coh-dest" className={inputCls} style={inputSty} value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} /></Field>
        <Field id="coh-dates" label="Dates"><input id="coh-dates" className={inputCls} style={inputSty} value={f.dates} onChange={(e) => setF({ ...f, dates: e.target.value })} /></Field>
      </div>
      {err && <p role="alert" className="text-sm mt-4" style={{ color: "#DC2626" }}>{err}</p>}
    </AppModal>
  );
}

/* ───────────────────────── Generic confirm / add-member ───────────────────────── */
function ConfirmModal({ open, title, message, confirmLabel, onClose, onConfirm }: { open: boolean; title: string; message: string; confirmLabel: string; onClose: () => void; onConfirm: () => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) setErr(null); }
  const go = async () => {
    if (busy) return;
    setBusy(true); const e = await onConfirm(); setBusy(false);
    if (e) setErr(e); else onClose();
  };
  return (
    <AppModal open={open} onClose={onClose} busy={busy} size="sm" title={title}
      footer={({ requestClose }) => <Footer requestClose={requestClose} onSave={go} busy={busy} label={confirmLabel} destructive />}>
      <p className="text-sm" style={{ color: "#4B5563" }}>{message}</p>
      {err && <p role="alert" className="text-sm mt-3" style={{ color: "#DC2626" }}>{err}</p>}
    </AppModal>
  );
}

function AddMemberModal({ cohort, onClose, onSaved }: { cohort: Cohort | null; onClose: () => void; onSaved: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((cohort?.id ?? null) !== lastId) { setLastId(cohort?.id ?? null); setEmail(""); setErr(null); }
  const save = async () => {
    if (busy || !cohort) return;
    if (!email.trim()) { setErr("Email is required."); return; }
    setBusy(true); setErr(null);
    const res = await apiCallCoded("POST", `/admin/cohorts/${cohort.id}/members`, { email: email.trim() });
    setBusy(false);
    if (!res.ok) { setErr(errMsg(res)); return; }
    onSaved(); onClose();
  };
  return (
    <AppModal open={!!cohort} onClose={onClose} busy={busy} dirty={email.length > 0} size="sm" title="Add associate" description={cohort?.programTitle}
      footer={({ requestClose }) => <Footer requestClose={requestClose} onSave={save} busy={busy} label="Add" />}>
      <Field id="mem-email" label="Dentist account email" hint="Must be an existing dentist account.">
        <input id="mem-email" type="email" className={inputCls} style={inputSty} value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      {err && <p role="alert" className="text-sm mt-3" style={{ color: "#DC2626" }}>{err}</p>}
    </AppModal>
  );
}

/* ───────────────────────── Detail panel ───────────────────────── */
function DsoDetail({ dso, onEdit }: { dso: Dso; onEdit: () => void }) {
  const { data, loading, error, refetch } = useApi<Cohort[]>(`/admin/dsos/${dso.id}/cohorts`);
  const cohorts = data ?? [];
  const [cohortForm, setCohortForm] = useState<{ cohort: Cohort | null } | null>(null);
  const [delCohort, setDelCohort] = useState<Cohort | null>(null);
  const [addTo, setAddTo] = useState<Cohort | null>(null);
  const [delMember, setDelMember] = useState<Member | null>(null);

  return (
    <div className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#9CA3AF" }}>DSO detail</p>
          <h3 className="font-bold break-words" style={{ color: "#0C1B33" }}>{dso.name}</h3>
          <p className="text-xs break-all" style={{ color: "#9CA3AF" }}>{dso.email ?? "No email"}{dso.phone ? ` · ${dso.phone}` : ""}</p>
        </div>
        <button type="button" onClick={onEdit} className={btnSm} style={{ background: "#0C1B3315", color: "#0C1B33" }}><Pencil size={12} /> Edit</button>
      </div>
      <p className="text-xs mb-4" style={{ color: "#6B7280" }}>
        Owner: {dso.ownerEmail ?? "not linked"} · {dso.locationCount ?? "—"} locations · {dso.associateCount ?? "—"} associates
      </p>

      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Cohorts</p>
        <button type="button" onClick={() => setCohortForm({ cohort: null })} className={btnSm} style={{ background: "#C9A84C", color: "#0C1B33" }}><Plus size={12} /> New cohort</button>
      </div>

      {loading && !data ? <p className="text-sm py-6 text-center" style={{ color: "#9CA3AF" }}>Loading cohorts…</p>
        : error ? <p className="text-sm py-6 text-center" style={{ color: "#DC2626" }}>Could not load cohorts ({error}).</p>
        : cohorts.length === 0 ? <p className="text-sm py-6 text-center" style={{ color: "#9CA3AF" }}>No cohorts yet.</p>
        : (
          <div className="flex flex-col gap-3">
            {cohorts.map((c) => (
              <div key={c.id} className="rounded-xl border p-3" style={{ borderColor: "#E8EAED" }}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{c.programTitle}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{[c.destination, c.dates].filter(Boolean).join(" · ") || "No destination or dates"}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => setAddTo(c)} className={btnSm} style={{ background: "#16A34A15", color: "#16A34A" }}><UserPlus size={12} /> Add associate</button>
                    <button type="button" aria-label={`Edit cohort ${c.programTitle}`} onClick={() => setCohortForm({ cohort: c })} className={btnSm} style={{ background: "#0C1B3315", color: "#0C1B33" }}><Pencil size={12} /></button>
                    <button type="button" aria-label={`Delete cohort ${c.programTitle}`} onClick={() => setDelCohort(c)} className={btnSm} style={{ background: "#FEF2F2", color: "#DC2626" }}><Trash2 size={12} /></button>
                  </div>
                </div>
                {c.members.length === 0 ? <p className="text-xs mt-2" style={{ color: "#9CA3AF" }}>No associates yet.</p> : (
                  <ul className="mt-2">
                    {c.members.map((m) => (
                      <li key={m.id} className="flex items-center gap-2 py-1.5 border-t text-xs" style={{ borderColor: "#F3F4F6" }}>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold truncate" style={{ color: "#0C1B33" }}>{m.name || m.email}</p>
                          <p className="truncate" style={{ color: "#9CA3AF" }}>{m.email}</p>
                        </div>
                        <span className="shrink-0" style={{ color: "#6B7280" }}>
                          {m.status ?? "no booking"}{m.casesCompleted != null ? ` · ${m.casesCompleted} cases` : ""}{m.completion ? ` · ${m.completion}` : ""}
                        </span>
                        <button type="button" aria-label={`Remove ${m.email}`} onClick={() => setDelMember(m)}
                          className="p-1.5 min-h-10 min-w-10 lg:min-h-0 lg:min-w-0 inline-flex items-center justify-center rounded-lg" style={{ color: "#DC2626" }}><X size={14} /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}

      <CohortFormModal dsoId={dso.id} cohort={cohortForm?.cohort ?? null} open={!!cohortForm} onClose={() => setCohortForm(null)} onSaved={refetch} />
      <AddMemberModal cohort={addTo} onClose={() => setAddTo(null)} onSaved={refetch} />
      <ConfirmModal open={!!delCohort} title="Delete cohort" confirmLabel="Delete"
        message={`Delete "${delCohort?.programTitle ?? ""}" and remove its ${delCohort?.members.length ?? 0} associate(s) from the cohort? Their bookings are not deleted.`}
        onClose={() => setDelCohort(null)}
        onConfirm={async () => { const r = await apiCallCoded("DELETE", `/admin/cohorts/${delCohort!.id}`); if (r.ok) refetch(); return r.ok ? null : errMsg(r); }} />
      <ConfirmModal open={!!delMember} title="Remove associate" confirmLabel="Remove"
        message={`Remove ${delMember?.email ?? ""} from this cohort?`} onClose={() => setDelMember(null)}
        onConfirm={async () => { const r = await apiCallCoded("DELETE", `/admin/cohort-members/${delMember!.id}`); if (r.ok) refetch(); return r.ok ? null : errMsg(r); }} />
    </div>
  );
}

/* ───────────────────────── Organisations tab ───────────────────────── */
function OrganisationsTab() {
  const { data, loading, error, refetch } = useApi<Dso[]>("/admin/dsos");
  const [selected, setSelected] = useState<string | null>(null);
  const [form, setForm] = useState<{ dso: Dso | null } | null>(null);
  const list = data ?? [];
  const sel = list.find((d) => d.id === selected) ?? null;

  return (
    <div>
      <div className="flex justify-end mb-4">
        <button type="button" onClick={() => setForm({ dso: null })} className="flex items-center gap-2 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-sm font-semibold" style={{ background: "#C9A84C", color: "#0C1B33" }}>
          <Plus size={15} /> New DSO
        </button>
      </div>
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        <div className="w-full flex-1 min-w-0 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          {loading && !data ? <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading DSOs…</div>
            : error ? <div className="p-10 text-center text-sm" style={{ color: "#DC2626" }}>Could not load DSOs ({error}).</div>
            : list.length === 0 ? <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>No DSOs yet. Create the first one.</div>
            : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr style={{ background: "#F8F9FB" }}>
                      {["Name", "Contact", "Owner", "Cohorts", "Created"].map((h) => <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((d) => (
                      <tr key={d.id} className="border-t cursor-pointer" style={{ borderColor: "#F3F4F6", background: selected === d.id ? "#FFFDF5" : "white" }}
                        onClick={() => setSelected(selected === d.id ? null : d.id)}>
                        <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>
                          <button type="button" className="text-left min-h-10 lg:min-h-0" aria-pressed={selected === d.id}>{d.name}</button>
                        </td>
                        <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{d.contactName ?? "—"}{d.contactRole ? ` (${d.contactRole})` : ""}<br /><span style={{ color: "#9CA3AF" }}>{d.email ?? ""}</span></td>
                        <td className="px-4 py-3.5 text-xs break-all" style={{ color: "#6B7280" }}>{d.ownerEmail ?? "—"}</td>
                        <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{d.cohortCount}</td>
                        <td className="px-4 py-3.5 text-xs" style={{ color: "#9CA3AF" }}>{d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </div>
        {sel && <div className="w-full lg:w-[28rem] shrink-0"><DsoDetail key={sel.id} dso={sel} onEdit={() => setForm({ dso: sel })} /></div>}
      </div>
      <DsoFormModal dso={form?.dso ?? null} open={!!form} onClose={() => setForm(null)} onSaved={(id) => { refetch(); if (id && !form?.dso) setSelected(id); }} />
    </div>
  );
}

/* ───────────────────────── Associate requests tab ───────────────────────── */
function CohortSelect({ dsoId, value, onChange }: { dsoId: string; value: string; onChange: (v: string) => void }) {
  const { data: cohorts, loading } = useApi<Cohort[]>(`/admin/dsos/${dsoId}/cohorts`);
  return (
    <Field id="appr-cohort" label="Cohort *">
      <select id="appr-cohort" className={inputCls} style={inputSty} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{loading ? "Loading…" : "Select a cohort…"}</option>
        {(cohorts ?? []).map((c) => <option key={c.id} value={c.id}>{c.programTitle}{c.dates ? ` (${c.dates})` : ""}</option>)}
      </select>
      {cohorts && cohorts.length === 0 && <p className="text-xs mt-1" style={{ color: "#D97706" }}>This DSO has no cohorts. Create one first.</p>}
    </Field>
  );
}

function ApproveModal({ req, onClose, onDone }: { req: AssocReq | null; onClose: () => void; onDone: () => void }) {
  const [cohortId, setCohortId] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ added: string[]; notFound: string[]; alreadyMember: string[] } | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((req?.id ?? null) !== lastId) { setLastId(req?.id ?? null); setCohortId(""); setErr(null); setResult(null); }

  const needsCohort = !!req && !req.cohortId;
  const go = async () => {
    if (!req || busy) return;
    if (needsCohort && !cohortId) { setErr("Choose a cohort first."); return; }
    setBusy(true); setErr(null);
    const res = await apiCallCoded("PUT", `/admin/associate-requests/${req.id}/approve`, needsCohort ? { cohortId } : {});
    setBusy(false);
    if (!res.ok) { setErr(errMsg(res)); return; }
    setResult(res.data); onDone();
  };
  const list = (label: string, v: string[]) => v.length > 0 && <p className="text-sm"><span className="font-semibold">{label}:</span> {v.join(", ")}</p>;

  return (
    <AppModal open={!!req} onClose={onClose} busy={busy} size="sm" title={result ? "Request approved" : "Approve request"} description={req ? `${req.dsoName} · ${req.associates.length} associate(s)` : undefined}
      footer={({ requestClose }) => result ? (
        <div className="flex justify-end"><button type="button" onClick={onClose} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold" style={{ background: "#0C1B33", color: "white" }}>Done</button></div>
      ) : <Footer requestClose={requestClose} onSave={go} busy={busy} label="Approve" />}>
      {result ? (
        <div className="flex flex-col gap-2" style={{ color: "#0C1B33" }} role="status">
          {list("Added", result.added)}{list("Not found (no account)", result.notFound)}{list("Already members", result.alreadyMember)}
          {result.added.length + result.notFound.length + result.alreadyMember.length === 0 && <p className="text-sm">No associates were changed.</p>}
        </div>
      ) : (
        <>
          <p className="text-sm mb-3" style={{ color: "#4B5563" }}>Associates with an existing dentist account are added to the cohort.</p>
          {needsCohort ? (
            <CohortSelect dsoId={req!.dsoId} value={cohortId} onChange={setCohortId} />
          ) : <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Cohort: {req?.cohortTitle}</p>}
          {err && <p role="alert" className="text-sm mt-3" style={{ color: "#DC2626" }}>{err}</p>}
        </>
      )}
    </AppModal>
  );
}

function RequestsTab() {
  const [status, setStatus] = useState("pending");
  const { data, loading, error, refetch } = useApi<{ items: AssocReq[]; notInstalled?: boolean }>(`/admin/associate-requests?status=${status}`);
  const [approving, setApproving] = useState<AssocReq | null>(null);
  const [rejecting, setRejecting] = useState<AssocReq | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const items = data?.items ?? [];

  return (
    <div>
      {data?.notInstalled && <div role="alert" className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF3C7", color: "#92400E" }}>{MIGRATION_MSG}</div>}
      {notice && <div role="status" className="mb-4 p-3 rounded-lg text-sm" style={{ background: notice.ok ? "#F0FDF4" : "#FEF2F2", color: notice.ok ? "#15803D" : "#DC2626" }}>{notice.text}</div>}
      <div className="mb-4">
        <label htmlFor="req-status" className="sr-only">Filter by status</label>
        <select id="req-status" value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 min-h-10 lg:min-h-0 text-sm rounded-lg border bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
          <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
        </select>
      </div>
      {loading && !data ? <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading requests…</div>
        : error ? <div className="p-10 text-center text-sm" style={{ color: "#DC2626" }}>Could not load requests ({error}).</div>
        : items.length === 0 ? <div className="bg-white rounded-xl border p-10 text-center text-sm" style={{ borderColor: "#E8EAED", color: "#9CA3AF" }}>No {status} requests.</div>
        : (
          <div className="grid gap-3 md:grid-cols-2">
            {items.map((r) => (
              <div key={r.id} className="bg-white rounded-xl border p-4" style={{ borderColor: "#E8EAED" }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm" style={{ color: "#0C1B33" }}>{r.dsoName}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{r.cohortTitle ? `Cohort: ${r.cohortTitle}` : "No cohort specified"} · {new Date(r.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: r.status === "pending" ? "#FEF3C7" : r.status === "approved" ? "#16A34A15" : "#FEF2F2", color: r.status === "pending" ? "#D97706" : r.status === "approved" ? "#16A34A" : "#DC2626" }}>{r.status}</span>
                </div>
                <ul className="mt-3 text-xs">
                  {r.associates.map((a, i) => <li key={i} className="py-1 border-t" style={{ borderColor: "#F3F4F6", color: "#0C1B33" }}>{a.name} <span style={{ color: "#9CA3AF" }}>{a.email}</span></li>)}
                </ul>
                {r.note && <p className="mt-3 p-2.5 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>{r.note}</p>}
                {r.adminNotes && <p className="mt-2 text-xs" style={{ color: "#6B7280" }}>Admin note: {r.adminNotes}</p>}
                {r.status === "pending" && (
                  <div className="flex gap-2 mt-3">
                    <button type="button" onClick={() => setApproving(r)} className={btnSm} style={{ background: "#16A34A", color: "white" }}>Approve</button>
                    <button type="button" onClick={() => setRejecting(r)} className={btnSm} style={{ background: "#FEF2F2", color: "#DC2626" }}>Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      <ApproveModal req={approving} onClose={() => setApproving(null)} onDone={refetch} />
      <ReasonDialog open={!!rejecting} onClose={() => setRejecting(null)} title="Reject request" message={rejecting ? `Reject the request from ${rejecting.dsoName}?` : undefined}
        confirmLabel="Reject" destructive
        onConfirm={async (reason) => {
          const res = await apiCallCoded("PUT", `/admin/associate-requests/${rejecting!.id}/reject`, reason ? { reason } : {});
          if (res.ok) { setNotice({ ok: true, text: "Request rejected." }); setRejecting(null); refetch(); }
          else setNotice({ ok: false, text: errMsg(res) });
        }} />
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */
export default function AdminDSOs() {
  const [tab, setTab] = useState<"orgs" | "requests">("orgs");
  const tabBtn = (k: typeof tab, label: string) => (
    <button type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="px-4 py-2 min-h-10 lg:min-h-0 text-sm font-semibold rounded-lg"
      style={{ background: tab === k ? "#0C1B33" : "white", color: tab === k ? "white" : "#6B7280", border: "1px solid #E8EAED" }}>{label}</button>
  );
  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>DSOs</h1>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Manage organisations, training cohorts and associate requests.</p>
      </div>
      <div role="tablist" aria-label="DSO sections" className="flex flex-wrap gap-2 mb-5">{tabBtn("orgs", "Organisations")}{tabBtn("requests", "Associate requests")}</div>
      {tab === "orgs" ? <OrganisationsTab /> : <RequestsTab />}
    </div>
  );
}
