import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useApi, apiCall, clearApiCache } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";

const BOOKING_STATUS = ["pending", "booked", "active", "completed", "cancelled"];
const PAYMENT_STATUS = ["pending", "deposit_paid", "paid_in_full", "refunded", "partial_refund"];
const one = (v: any) => (Array.isArray(v) ? v[0] : v);
const lbl = (s: string) => s.replace(/_/g, " ");

const input = "w-full px-3 py-2 rounded-lg border text-xs";
const bd = { borderColor: "#E8EAED" } as const;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block mb-3">
      <span className="block text-xs font-semibold mb-1" style={{ color: "#9CA3AF" }}>{label}</span>
      {children}
    </label>
  );
}

async function authedJson(path: string) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
  return res.ok ? res.json() : null;
}

export default function AdminBookings() {
  const { data: bookings, loading, refetch } = useApi<any[]>("/admin/bookings");
  const [search,   setSearch]   = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail,   setDetail]   = useState<any | null>(null);
  const [form,     setForm]     = useState<Record<string, any>>({});
  const [msg,      setMsg]      = useState<string | null>(null);
  const [busy,     setBusy]     = useState(false);
  const [newItem,  setNewItem]  = useState("");
  const [matTitle, setMatTitle] = useState("");

  const loadDetail = async (id: string) => {
    const d = await authedJson(`/admin/bookings/${id}`);
    setDetail(d);
    if (d) setForm({
      status: d.status, payment_status: d.payment_status, dates: d.dates ?? "", clinic: d.clinic ?? "", instructor: d.instructor ?? "",
      minimum_cases: d.minimum_cases ?? 0, expected_cases: d.expected_cases ?? 0,
      total_price: d.total_price ?? "", deposit_amount: d.deposit_amount ?? "",
      accommodation: d.accommodation ?? "", check_in: d.check_in ?? "", check_out: d.check_out ?? "",
      transfer_info: d.transfer_info ?? "", whatsapp_line: d.whatsapp_line ?? "",
    });
  };

  useEffect(() => { setMsg(null); if (selected) loadDetail(selected); else setDetail(null); }, [selected]);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v: any) => (v === "" || v === null ? null : Number(v));
  const txt = (v: any) => (v === "" ? null : v);

  const save = async () => {
    if (!selected || busy) return;
    setMsg(null);
    const isInt = (v: any) => /^\d+$/.test(String(v).trim());
    if (!isInt(form.minimum_cases) || !isInt(form.expected_cases)) { setMsg("Minimum and expected cases must be whole numbers (0 or more)."); return; }
    const total = num(form.total_price), dep = num(form.deposit_amount);
    if ((total !== null && (isNaN(total) || total < 0)) || (dep !== null && (isNaN(dep) || dep < 0))) { setMsg("Prices must be 0 or more."); return; }
    if (total !== null && dep !== null && dep > total) { setMsg("Deposit cannot exceed the total price."); return; }
    if (form.check_in && form.check_out && form.check_out < form.check_in) { setMsg("Check-out must be on or after check-in."); return; }
    setBusy(true);
    const body = {
      status: form.status, payment_status: form.payment_status, dates: form.dates,
      clinic: txt(form.clinic), instructor: txt(form.instructor),
      minimum_cases: Number(form.minimum_cases), expected_cases: Number(form.expected_cases),
      total_price: num(form.total_price), deposit_amount: num(form.deposit_amount),
      accommodation: txt(form.accommodation), check_in: txt(form.check_in), check_out: txt(form.check_out),
      transfer_info: txt(form.transfer_info), whatsapp_line: txt(form.whatsapp_line),
    };
    const res = await apiCall("PUT", `/admin/bookings/${selected}`, body);
    setBusy(false);
    if (res.ok) { setMsg("Saved."); refetch(); } else setMsg(res.error ?? "Save failed.");
  };

  const addItem = async () => {
    if (!selected || !newItem.trim()) return;
    const res = await apiCall("POST", `/admin/bookings/${selected}/checklist`, { item: newItem.trim() });
    if (res.ok) { setNewItem(""); loadDetail(selected); } else setMsg(res.error ?? "Could not add item.");
  };

  const deleteItem = async (itemId: string) => {
    if (!selected) return;
    await fetchDelete(`/admin/bookings/${selected}/checklist/${itemId}`);
    loadDetail(selected);
  };

  const fetchDelete = async (path: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    await fetch(`${API}${path}`, { method: "DELETE", headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
    clearApiCache(); // raw fetch bypasses apiCall, so invalidate cached GETs here
  };

  const uploadMaterial = async (file: File) => {
    if (!selected) return;
    setMsg(null);
    if (!matTitle.trim()) { setMsg("Enter a title for the material first."); return; }
    if (file.size > 25 * 1024 * 1024) { setMsg("File must be 25MB or smaller."); return; }
    setBusy(true);
    try {
      const signed = await apiCall("POST", `/admin/bookings/${selected}/materials/upload-url`, { name: file.name, size: file.size });
      if (!signed.ok) throw new Error(signed.error ?? "Could not prepare upload");
      const up = await supabase.storage.from("materials").uploadToSignedUrl(signed.data.path, signed.data.token, file);
      if (up.error) throw new Error(up.error.message);
      const ext = (file.name.split(".").pop() ?? "file").toUpperCase().slice(0, 10);
      const created = await apiCall("POST", `/admin/bookings/${selected}/materials`, {
        title: matTitle.trim(), type: ext, file_size: `${(file.size / 1024 / 1024).toFixed(1)} MB`, path: signed.data.path,
      });
      if (!created.ok) throw new Error(created.error ?? "Could not save material");
      setMatTitle(""); setMsg("Material uploaded. Release it when it is ready for the dentist.");
      loadDetail(selected);
    } catch (e: any) { setMsg(e.message ?? "Upload failed"); }
    setBusy(false);
  };

  const toggleRelease = async (m: any) => {
    const res = await apiCall("PUT", `/admin/bookings/materials/${m.id}/release`, { released: !m.is_released });
    if (res.ok && selected) loadDetail(selected);
  };

  const removeMaterial = async (m: any) => {
    if (!window.confirm(`Delete "${m.title}"? This cannot be undone.`)) return;
    await fetchDelete(`/admin/bookings/materials/${m.id}`);
    if (selected) loadDetail(selected);
  };

  const filtered = (bookings ?? []).filter((b) => {
    if (!search) return true;
    const u = one(b.users);
    return `${u?.first_name ?? ""} ${u?.last_name ?? ""} ${u?.email ?? ""} ${b.program_title ?? ""} ${b.destination ?? ""}`
      .toLowerCase().includes(search.toLowerCase());
  });

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading bookings…</div>;

  return (
    <div className="p-0 sm:p-6 max-w-7xl mx-auto">
      <h1 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.4rem" }}>Bookings</h1>
      <p className="text-sm mb-5" style={{ color: "#9CA3AF" }}>
        Edit booking details, manage the concierge checklist and release pre-program materials.
      </p>

      <div className="relative mb-4 max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#9CA3AF" }} />
        <input type="search" aria-label="Search bookings by dentist, program or destination" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dentist, program, destination…"
          className="w-full pl-9 pr-3 py-2 rounded-lg border text-xs" style={bd} />
      </div>

      <div className="flex gap-5 items-start flex-col lg:flex-row">
        <div className="flex-1 w-full overflow-x-auto rounded-xl border bg-white" style={bd}>
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr style={{ background: "#F8F9FB" }}>
                {["Dentist", "Program", "Dates", "Status", "Payment"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No bookings found.</td></tr>
              )}
              {filtered.map((b) => {
                const u = one(b.users);
                return (
                  <tr key={b.id} onClick={() => setSelected(b.id)} className="border-t cursor-pointer hover:bg-gray-50"
                    style={{ borderColor: "#F3F4F6", background: selected === b.id ? "#FFFBEB" : undefined }}>
                    <td className="px-4 py-3">
                      <p className="font-semibold" style={{ color: "#0C1B33" }}>{u ? `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() : "—"}</p>
                      <p className="text-xs" style={{ color: "#9CA3AF" }}>{u?.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{b.program_title}<br />{b.destination}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{b.dates}</td>
                    <td className="px-4 py-3 text-xs capitalize">{lbl(b.status)}</td>
                    <td className="px-4 py-3 text-xs capitalize">{lbl(b.payment_status)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="w-full lg:w-[380px] rounded-xl border bg-white p-5 flex-shrink-0" style={bd}>
            <div className="flex items-center justify-between mb-4">
              <p className="font-bold text-sm" style={{ color: "#0C1B33" }}>Booking details</p>
              <button onClick={() => setSelected(null)} aria-label="Close" className="min-w-10 min-h-10 lg:min-h-0 inline-flex items-center justify-center -mr-2"><X size={16} style={{ color: "#9CA3AF" }} /></button>
            </div>
            {!detail ? <p className="text-xs" style={{ color: "#9CA3AF" }}>Loading…</p> : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Status">
                    <select className={input} style={bd} value={form.status} onChange={(e) => set("status", e.target.value)}>
                      {BOOKING_STATUS.map((s) => <option key={s} value={s}>{lbl(s)}</option>)}
                    </select>
                  </Field>
                  <Field label="Payment">
                    <select className={input} style={bd} value={form.payment_status} onChange={(e) => set("payment_status", e.target.value)}>
                      {PAYMENT_STATUS.map((s) => <option key={s} value={s}>{lbl(s)}</option>)}
                    </select>
                  </Field>
                </div>
                <Field label="Dates"><input maxLength={200} className={input} style={bd} value={form.dates} onChange={(e) => set("dates", e.target.value)} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Clinic"><input className={input} style={bd} value={form.clinic} onChange={(e) => set("clinic", e.target.value)} /></Field>
                  <Field label="Instructor"><input className={input} style={bd} value={form.instructor} onChange={(e) => set("instructor", e.target.value)} /></Field>
                  <Field label="Minimum cases"><input type="number" inputMode="numeric" step={1} min={0} max={500} className={input} style={bd} value={form.minimum_cases} onChange={(e) => set("minimum_cases", e.target.value)} /></Field>
                  <Field label="Expected cases"><input type="number" inputMode="numeric" step={1} min={0} max={500} className={input} style={bd} value={form.expected_cases} onChange={(e) => set("expected_cases", e.target.value)} /></Field>
                  <Field label="Total price"><input type="number" min={0} className={input} style={bd} value={form.total_price} onChange={(e) => set("total_price", e.target.value)} /></Field>
                  <Field label="Deposit"><input type="number" min={0} className={input} style={bd} value={form.deposit_amount} onChange={(e) => set("deposit_amount", e.target.value)} /></Field>
                  <Field label="Check-in"><input type="date" className={input} style={bd} value={form.check_in} onChange={(e) => set("check_in", e.target.value)} /></Field>
                  <Field label="Check-out"><input type="date" min={form.check_in || undefined} className={input} style={bd} value={form.check_out} onChange={(e) => set("check_out", e.target.value)} /></Field>
                </div>
                <Field label="Accommodation"><input maxLength={500} className={input} style={bd} value={form.accommodation} onChange={(e) => set("accommodation", e.target.value)} /></Field>
                <Field label="Transfer info"><input maxLength={500} className={input} style={bd} value={form.transfer_info} onChange={(e) => set("transfer_info", e.target.value)} /></Field>
                <Field label="WhatsApp line"><input maxLength={50} className={input} style={bd} value={form.whatsapp_line} onChange={(e) => set("whatsapp_line", e.target.value)} /></Field>
                <button onClick={save} disabled={busy} className="w-full py-2.5 rounded-lg text-xs font-semibold mb-5"
                  style={{ background: "#0C1B33", color: "white", opacity: busy ? 0.6 : 1 }}>{busy ? "Working…" : "Save changes"}</button>

                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>Concierge checklist</p>
                {detail.checklist.length === 0 && <p className="text-xs mb-2" style={{ color: "#9CA3AF" }}>No items yet.</p>}
                {detail.checklist.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between text-xs py-1.5 border-b" style={{ borderColor: "#F3F4F6" }}>
                    <span style={{ color: c.is_done ? "#16A34A" : "#374151" }}>{c.is_done ? "✓ " : ""}{c.item}</span>
                    <button type="button" aria-label={`Remove checklist item ${c.item}`} onClick={() => deleteItem(c.id)} style={{ color: "#DC2626" }}>Remove</button>
                  </div>
                ))}
                <div className="flex gap-2 mt-2 mb-5">
                  <input className={input} style={bd} aria-label="New checklist item" placeholder="New checklist item" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
                  <button onClick={addItem} className="px-3 rounded-lg text-xs font-semibold" style={{ background: "#F3F4F6", color: "#374151" }}>Add</button>
                </div>

                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>Materials</p>
                {detail.materials.length === 0 && <p className="text-xs mb-2" style={{ color: "#9CA3AF" }}>No materials yet.</p>}
                {detail.materials.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between text-xs py-1.5 border-b gap-2" style={{ borderColor: "#F3F4F6" }}>
                    <span style={{ color: "#374151" }}>{m.title} <span style={{ color: "#9CA3AF" }}>· {m.type} {m.file_size}</span></span>
                    <span className="flex gap-2 flex-shrink-0">
                      <button onClick={() => toggleRelease(m)} style={{ color: m.is_released ? "#D97706" : "#16A34A", fontWeight: 600 }}>
                        {m.is_released ? "Unrelease" : "Release"}
                      </button>
                      <button onClick={() => removeMaterial(m)} style={{ color: "#DC2626" }}>Delete</button>
                    </span>
                  </div>
                ))}
                <div className="mt-2">
                  <input className={input} style={bd} aria-label="Material title" placeholder="Material title" value={matTitle} onChange={(e) => setMatTitle(e.target.value)} />
                  <label className="mt-2 flex items-center justify-center py-2 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{ background: "#0C1B33", color: "white", opacity: busy ? 0.6 : 1 }}>
                    Choose file & upload (max 25MB)
                    <input type="file" className="hidden" disabled={busy}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadMaterial(f); e.target.value = ""; }} />
                  </label>
                </div>
                {msg && <p className="mt-3 text-xs" style={{ color: "#6B7280" }}>{msg}</p>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
