import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { apiCallCoded } from "../../../lib/apiCode";
import AppModal from "../../components/ui/AppModal";

interface Destination {
  id: string;
  country: string;
  city: string;
  flag: string | null;
  focus: string | null;
  description: string | null;
  image_url: string | null;
  is_active: boolean | null;
}

const EMPTY = { country: "", city: "", flag: "", focus: "", description: "", image_url: "", is_active: true };
type Form = typeof EMPTY;

const input = "w-full border rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]";
const bd = { borderColor: "#E8EAED", color: "#0C1B33" };

export default function AdminDestinations() {
  const { data, loading, error, refetch } = useApi<Destination[]>("/admin/destinations");
  const [editing, setEditing] = useState<Destination | "new" | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [initial, setInitial] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => { setForm(EMPTY); setInitial(EMPTY); setFormError(null); setEditing("new"); };
  const openEdit = (d: Destination) => {
    const f: Form = {
      country: d.country, city: d.city, flag: d.flag ?? "", focus: d.focus ?? "",
      description: d.description ?? "", image_url: d.image_url ?? "", is_active: d.is_active !== false,
    };
    setForm(f); setInitial(f); setFormError(null); setEditing(d);
  };

  const dirty = editing !== null && JSON.stringify(form) !== JSON.stringify(initial);

  const save = async () => {
    if (busy || !editing) return;
    if (!form.country.trim() || !form.city.trim()) { setFormError("Country and city are required."); return; }
    setBusy(true); setFormError(null);
    const body = {
      country: form.country.trim(), city: form.city.trim(),
      flag: form.flag.trim() || null, focus: form.focus.trim() || null,
      description: form.description.trim() || null, image_url: form.image_url.trim() || null,
      is_active: form.is_active,
    };
    const res = editing === "new"
      ? await apiCallCoded("POST", "/admin/destinations", body)
      : await apiCallCoded("PUT", `/admin/destinations/${editing.id}`, body);
    setBusy(false);
    if (!res.ok) { setFormError(res.error ?? "Could not save the destination."); return; }
    setEditing(null);
    refetch();
  };

  const toggleActive = async (d: Destination) => {
    if (togglingId) return;
    setTogglingId(d.id); setPageError(null);
    const res = await apiCallCoded("PUT", `/admin/destinations/${d.id}`, { is_active: d.is_active === false });
    setTogglingId(null);
    if (!res.ok) { setPageError(res.error ?? "Could not update the destination."); return; }
    refetch();
  };

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading destinations…</div>;
  if (error) return <div className="p-10 text-center text-sm" style={{ color: "#DC2626" }}>Could not load destinations.</div>;

  const rows = data ?? [];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Destinations</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>
            {rows.length} total. Inactive destinations are hidden from the public site and the program form.
          </p>
        </div>
        <button type="button" onClick={openNew}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-sm font-semibold"
          style={{ background: "#0C1B33", color: "white" }}>
          <Plus size={14} /> Add destination
        </button>
      </div>

      {pageError && <p role="alert" className="text-xs p-3 rounded-lg mb-4" style={{ background: "#FEF2F2", color: "#DC2626" }}>{pageError}</p>}

      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr style={{ background: "#F8F9FB" }}>
                {["Destination", "Focus", "Status", "Actions"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const active = d.is_active !== false;
                return (
                  <tr key={d.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold" style={{ color: "#0C1B33" }}>{d.flag ? `${d.flag} ` : ""}{d.city}</p>
                      <p className="text-xs" style={{ color: "#9CA3AF" }}>{d.country}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{d.focus ?? "—"}</td>
                    <td className="px-4 py-3.5">
                      <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                        style={{ background: active ? "#16A34A15" : "#F3F4F6", color: active ? "#16A34A" : "#6B7280" }}>
                        {active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex gap-2">
                        <button type="button" onClick={() => openEdit(d)} aria-label={`Edit ${d.city}`}
                          className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg font-semibold min-h-10 lg:min-h-0"
                          style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                          <Pencil size={11} /> Edit
                        </button>
                        <button type="button" disabled={togglingId === d.id} onClick={() => toggleActive(d)}
                          className="text-xs px-2.5 py-1.5 rounded-lg font-semibold min-h-10 lg:min-h-0 disabled:opacity-50"
                          style={{ background: active ? "#FEF2F2" : "#F0FDF4", color: active ? "#DC2626" : "#15803D" }}>
                          {active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-10 text-center text-sm" style={{ color: "#9CA3AF" }}>No destinations yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AppModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "Add destination" : "Edit destination"}
        dirty={dirty}
        busy={busy}
        footer={({ requestClose }) => (
          <div className="flex justify-end gap-2">
            <button type="button" onClick={requestClose} disabled={busy}
              className="px-4 py-2 rounded-lg text-sm font-semibold border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button type="button" onClick={save} disabled={busy}
              className="px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: "#C9A84C", color: "#0C1B33" }}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        )}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold" style={{ color: "#374151" }}>Country *
              <input className={`${input} mt-1`} style={bd} maxLength={100} value={form.country} onChange={(e) => set("country", e.target.value)} />
            </label>
            <label className="block text-xs font-semibold" style={{ color: "#374151" }}>City *
              <input className={`${input} mt-1`} style={bd} maxLength={100} value={form.city} onChange={(e) => set("city", e.target.value)} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block text-xs font-semibold" style={{ color: "#374151" }}>Flag
              <input className={`${input} mt-1`} style={bd} maxLength={16} placeholder="🇪🇬" value={form.flag} onChange={(e) => set("flag", e.target.value)} />
            </label>
            <label className="block text-xs font-semibold col-span-2" style={{ color: "#374151" }}>Focus
              <input className={`${input} mt-1`} style={bd} maxLength={200} value={form.focus} onChange={(e) => set("focus", e.target.value)} />
            </label>
          </div>
          <label className="block text-xs font-semibold" style={{ color: "#374151" }}>Description
            <textarea className={`${input} mt-1`} style={bd} rows={4} maxLength={2000} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </label>
          <label className="block text-xs font-semibold" style={{ color: "#374151" }}>Image URL
            <input type="url" className={`${input} mt-1`} style={bd} maxLength={500} placeholder="https://…" value={form.image_url} onChange={(e) => set("image_url", e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm" style={{ color: "#0C1B33" }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} />
            Active (visible on the public site)
          </label>
          {formError && <p role="alert" className="text-xs p-2 rounded-lg" style={{ background: "#FEF2F2", color: "#DC2626" }}>{formError}</p>}
        </div>
      </AppModal>
    </div>
  );
}
