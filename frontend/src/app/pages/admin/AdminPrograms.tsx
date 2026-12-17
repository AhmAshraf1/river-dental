import { useState } from "react";
import { Plus, Edit2, Trash2, MapPin, Calendar, Users, DollarSign, CheckCircle2 } from "lucide-react";
import { usePrograms } from "../../../hooks/usePrograms";
import { useApi, apiCall } from "../../../hooks/useApi";

export default function AdminPrograms() {
  const [showBuilder, setShowBuilder] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const { programs: PROGRAMS, loading: programsLoading, refetch } = usePrograms();
  const { data: destinations } = useApi<any[]>("/destinations");
  const EMPTY = {
    id: "", title: "", subtitle: "", destinationId: "", instructor: "",
    dates: "", duration: "", level: "", price: "", caseMinimum: "", description: "",
  };
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSave = async () => {
    setFormError(null);
    const price = Number(form.price);
    const caseMinimum = Number(form.caseMinimum);
    if (saving) return;
    if (!form.title.trim() || !form.destinationId || !form.duration.trim() || !(price > 0) || !(caseMinimum > 0)) {
      setFormError("Title, destination, duration, price and minimum cases are required.");
      return;
    }
    if (!Number.isInteger(caseMinimum)) { setFormError("Minimum cases must be a whole number."); return; }
    if (caseMinimum > 500) { setFormError("Minimum cases cannot exceed 500."); return; }
    if (price > 1_000_000) { setFormError("Price cannot exceed 1,000,000."); return; }
    const body = {
      title: form.title.trim(), destination_id: form.destinationId, duration: form.duration.trim(),
      price, case_minimum: caseMinimum,
      // null clears the field when editing; omitted on create
      subtitle: form.subtitle.trim() || (editMode ? null : undefined),
      instructor: form.instructor.trim() || (editMode ? null : undefined),
      level: form.level || (editMode ? null : undefined),
      next_date: form.dates.trim() || (editMode ? null : undefined),
      description: form.description.trim() || (editMode ? null : undefined),
    };
    setSaving(true);
    const res = editMode && form.id
      ? await apiCall("PUT", `/admin/programs/${form.id}`, body)
      : await apiCall("POST", "/admin/programs", body);
    setSaving(false);
    if (!res.ok) { setFormError(res.error ?? "Could not save the program."); return; }
    setSaved(true);
    refetch();
    setTimeout(() => { setSaved(false); setShowBuilder(false); }, 1200);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Remove "${title}" from the site? It will be hidden (soft delete).`)) return;
    const res = await apiCall("DELETE", `/admin/programs/${id}`);
    if (res.ok) refetch(); else window.alert(res.error ?? "Could not delete the program.");
  };

  const inputCls = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
  const inputSty = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Program Builder</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>Create and manage clinical training programs manually.</p>
        </div>
        <button
          onClick={() => { setShowBuilder(true); setEditMode(false); setForm(EMPTY); setFormError(null); }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg min-h-10 lg:min-h-0 text-sm font-semibold transition-all hover:opacity-90"
          style={{ background: "#C9A84C", color: "#0C1B33" }}
        >
          <Plus size={15} /> New Program
        </button>
      </div>

      {/* Program Builder Form */}
      {showBuilder && (
        <div className="bg-white rounded-2xl border p-4 sm:p-6 mb-6" style={{ borderColor: "#E8EAED" }}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>
              {editMode ? "Edit Program" : "Create New Program"}
            </h3>
            <button type="button" onClick={() => setShowBuilder(false)} className="text-xs min-h-10 lg:min-h-0 px-2" style={{ color: "#9CA3AF" }}>✕ Cancel</button>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="program-title" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Program Title *</label>
              <input id="program-title" className={inputCls} style={inputSty} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Full Arch Rehabilitation" />
            </div>
            <div>
              <label htmlFor="program-subtitle" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Subtitle</label>
              <input id="program-subtitle" className={inputCls} style={inputSty} value={form.subtitle} onChange={(e) => set("subtitle", e.target.value)} placeholder="e.g. All-on-4 / All-on-6 Mastery" />
            </div>
            <div>
              <label htmlFor="program-destination" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Destination *</label>
              <select id="program-destination" className={`${inputCls} appearance-none`} style={inputSty} value={form.destinationId} onChange={(e) => set("destinationId", e.target.value)}>
                <option value="">Select destination...</option>
                {(destinations ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.city}, {d.country}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="program-instructor" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Lead Instructor</label>
              <input id="program-instructor" className={inputCls} style={inputSty} maxLength={120} value={form.instructor} onChange={(e) => set("instructor", e.target.value)} placeholder="e.g. Dr. Ricardo Salinas, DDS" />
            </div>
            <div>
              <label htmlFor="program-dates" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Program Dates</label>
              <input id="program-dates" className={inputCls} style={inputSty} maxLength={60} value={form.dates} onChange={(e) => set("dates", e.target.value)} placeholder="e.g. March 10–14, 2026" />
            </div>
            <div>
              <label htmlFor="program-duration" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Duration *</label>
              <input id="program-duration" className={inputCls} style={inputSty} maxLength={60} value={form.duration} onChange={(e) => set("duration", e.target.value)} placeholder="e.g. 5 Days" />
            </div>
            <div>
              <label htmlFor="program-level" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Experience Level</label>
              <select id="program-level" className={`${inputCls} appearance-none`} style={inputSty} value={form.level} onChange={(e) => set("level", e.target.value)}>
                <option value="">Select level...</option>
                <option>All Levels</option>
                <option>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div>
              <label htmlFor="program-price" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Price (USD) *</label>
              <input id="program-price" type="number" inputMode="decimal" min={1} max={1000000} className={inputCls} style={inputSty} value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="e.g. 5800" />
            </div>
            <div>
              <label htmlFor="program-case-minimum" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Minimum Case Guarantee *</label>
              <input id="program-case-minimum" type="number" inputMode="numeric" step={1} min={1} max={500} className={inputCls} style={inputSty} value={form.caseMinimum} onChange={(e) => set("caseMinimum", e.target.value)} placeholder="e.g. 4" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="program-description" className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>Description</label>
              <textarea id="program-description" maxLength={2000} className={inputCls} style={{ ...inputSty, resize: "none" }} rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Program overview..." />
            </div>
          </div>
          {formError && <p role="alert" className="text-xs mt-3" style={{ color: "#DC2626" }}>{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t" style={{ borderColor: "#F3F4F6" }}>
            <button onClick={() => setShowBuilder(false)} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button onClick={handleSave} disabled={saving || saved} className="flex items-center gap-2 px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold disabled:opacity-60" style={{ background: "#0C1B33", color: "white" }}>
              {saved ? <><CheckCircle2 size={14} /> Saved!</> : saving ? "Saving…" : "Save Program"}
            </button>
          </div>
        </div>
      )}

      {/* Existing Programs */}
      <div className="space-y-4">
        {programsLoading && <p className="text-sm text-center py-6" style={{ color: "#9CA3AF" }}>Loading programs…</p>}
        {PROGRAMS.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
            <div className="flex items-start justify-between gap-3 sm:gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="text-base break-words min-w-0" style={{ color: "#0C1B33", fontWeight: 700 }}>{p.title}</h3>
                  {p.badge && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "#C9A84C20", color: "#C9A84C" }}>{p.badge}</span>
                  )}
                  <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: "#16A34A15", color: "#16A34A" }}>Active</span>
                </div>
                <p className="text-sm mb-3" style={{ color: "#9CA3AF" }}>{p.subtitle}</p>
                <div className="flex flex-wrap gap-3 text-xs">
                  {[
                    { icon: MapPin, val: p.destination },
                    { icon: Calendar, val: p.nextDate },
                    { icon: Users, val: `Min. ${p.caseMinimum} cases` },
                    { icon: DollarSign, val: `$${p.price.toLocaleString()}` },
                  ].map((tag) => {
                    const Icon = tag.icon;
                    return (
                      <span key={tag.val} className="flex items-center gap-1 px-2.5 py-1 rounded-full" style={{ background: "#F3F4F6", color: "#6B7280" }}>
                        <Icon size={10} />
                        {tag.val}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button
                  type="button"
                  aria-label={`Edit ${p.title}`}
                  onClick={() => {
                    setForm({ id: p.id, title: p.title, subtitle: p.subtitle, destinationId: p.destinationId ?? "", instructor: p.instructor, dates: p.nextDate, duration: p.duration, level: p.level, price: String(p.price), caseMinimum: String(p.caseMinimum), description: p.description }); setFormError(null);
                    setEditMode(true);
                    setShowBuilder(true);
                  }}
                  className="p-2 min-w-10 min-h-10 lg:min-w-0 lg:min-h-0 inline-flex items-center justify-center rounded-lg border transition-all hover:bg-gray-50"
                  style={{ borderColor: "#E8EAED" }}
                >
                  <Edit2 size={14} style={{ color: "#6B7280" }} />
                </button>
                <button type="button" aria-label={`Delete ${p.title}`} onClick={() => handleDelete(p.id, p.title)} className="p-2 min-w-10 min-h-10 lg:min-w-0 lg:min-h-0 inline-flex items-center justify-center rounded-lg border transition-all hover:bg-red-50" style={{ borderColor: "#E8EAED" }}>
                  <Trash2 size={14} style={{ color: "#DC2626" }} />
                </button>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t text-xs" style={{ borderColor: "#F3F4F6", color: "#9CA3AF" }}>
              <span>Instructor: <strong style={{ color: "#0C1B33" }}>{p.instructor}</strong></span>
              <span className="mx-3">·</span>
              <span>Level: <strong style={{ color: "#0C1B33" }}>{p.level}</strong></span>
              <span className="mx-3">·</span>
              <span>Duration: <strong style={{ color: "#0C1B33" }}>{p.duration}</strong></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
