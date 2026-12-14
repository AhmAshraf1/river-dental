import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";

export const CASE_TYPE_OPTIONS = [
  "Single Implant", "Multiple Implants", "All-on-4", "All-on-6",
  "Sinus Lift", "Bone Graft", "Perio Surgery", "Crown Lengthening",
  "Oral Surgery", "Complex Extraction", "Other",
];

interface Eligible {
  bookingId: string; programTitle: string; destination: string; clinic: string | null;
  instructor: string | null; dates: string; minimumCases: number; expectedCases: number | null;
  caseTypes: string[]; dentistName: string;
}

interface Props { onClose: () => void; onSaved: () => void; }

export default function RecordCaseLogModal({ onClose, onSaved }: Props) {
  const { data: bookings, loading } = useApi<Eligible[]>("/case-logs/eligible-bookings");
  const [bookingId,  setBookingId]  = useState("");
  const [actual,     setActual]     = useState("");
  const [types,      setTypes]      = useState<string[]>([]);
  const [reportedBy, setReportedBy] = useState("");
  const [notes,      setNotes]      = useState("");
  const [errors,     setErrors]     = useState<Record<string, string>>({});
  const [serverErr,  setServerErr]  = useState<string | null>(null);
  const [saving,     setSaving]     = useState(false);

  const booking = useMemo(() => (bookings ?? []).find(b => b.bookingId === bookingId), [bookings, bookingId]);

  // Escape closes the dialog
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const pickBooking = (id: string) => {
    setBookingId(id);
    const b = (bookings ?? []).find(x => x.bookingId === id);
    setReportedBy(b?.instructor ?? "");
    setTypes([]);
    setErrors(p => ({ ...p, bookingId: "" }));
  };

  const allTypes = useMemo(() => {
    const first = booking?.caseTypes ?? [];
    return [...first, ...CASE_TYPE_OPTIONS.filter(o => !first.includes(o))];
  }, [booking]);

  const toggleType = (t: string) => {
    setTypes(p => p.includes(t) ? p.filter(x => x !== t) : [...p, t]);
    setErrors(p => ({ ...p, types: "" }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!bookingId) e.bookingId = "Select a booking.";
    if (actual.trim() === "") e.actual = "Enter the number of cases completed.";
    else if (!/^\d+$/.test(actual.trim())) e.actual = "Whole numbers only (0 or more).";
    else if (Number(actual) > 500) e.actual = "Maximum is 500.";
    if (types.length === 0) e.types = "Select at least one case type.";
    if (!reportedBy.trim()) e.reportedBy = "Enter the instructor who reported these cases.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setServerErr(null);
    if (!validate() || saving) return;
    setSaving(true);
    const res = await apiCall("POST", "/case-logs", {
      booking_id: bookingId,
      actual_cases: Number(actual),
      case_types: types,
      reported_by: reportedBy.trim(),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
    setSaving(false);
    if (!res.ok) { setServerErr(res.error ?? "Could not save the case log."); return; }
    onSaved();
  };

  const belowMin = booking && /^\d+$/.test(actual.trim()) && Number(actual) < booking.minimumCases;
  const cls = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none focus:border-[#C9A84C]";
  const lbl = "block text-xs font-semibold mb-1.5 uppercase tracking-wide";
  const Err = ({ k }: { k: string }) => errors[k] ? <p role="alert" className="text-xs mt-1" style={{ color:"#DC2626" }}>{errors[k]}</p> : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background:"rgba(12,27,51,0.55)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="rcl-title"
        className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor:"#E8EAED" }}>
          <h3 id="rcl-title" style={{ color:"#0C1B33",fontWeight:700,fontSize:"1.05rem" }}>Record case log</h3>
          <button type="button" onClick={onClose} aria-label="Close" style={{ color:"#9CA3AF" }}><X size={18}/></button>
        </div>

        <form onSubmit={submit} noValidate className="px-6 py-5 space-y-4">
          {serverErr && <div role="alert" className="px-4 py-3 rounded-xl text-sm" style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>{serverErr}</div>}

          <div>
            <label htmlFor="rcl-booking" className={lbl} style={{ color:"#6B7280" }}>Booking *</label>
            <select id="rcl-booking" className={cls} style={{ borderColor: errors.bookingId ? "#DC2626" : "#E8EAED" }}
              value={bookingId} onChange={e => pickBooking(e.target.value)} disabled={loading}>
              <option value="">{loading ? "Loading bookings…" : (bookings ?? []).length ? "Select a booking…" : "No bookings awaiting a case log"}</option>
              {(bookings ?? []).map(b => (
                <option key={b.bookingId} value={b.bookingId}>{b.dentistName} · {b.programTitle} · {b.dates}</option>
              ))}
            </select>
            <Err k="bookingId" />
          </div>

          {booking && (
            <div className="rounded-xl p-3 text-xs space-y-0.5" style={{ background:"#F8F9FB",color:"#4B5563" }}>
              <p><strong>Instructor:</strong> {booking.instructor ?? "—"}</p>
              <p><strong>Clinic:</strong> {booking.clinic ?? "—"} · {booking.destination}</p>
              <p><strong>Minimum cases:</strong> {booking.minimumCases}</p>
            </div>
          )}

          <div>
            <label htmlFor="rcl-actual" className={lbl} style={{ color:"#6B7280" }}>Cases completed *</label>
            <input id="rcl-actual" type="number" inputMode="numeric" min={0} max={500} step={1} className={cls}
              style={{ borderColor: errors.actual ? "#DC2626" : "#E8EAED" }}
              value={actual} onChange={e => { setActual(e.target.value); setErrors(p => ({ ...p, actual: "" })); }} />
            <Err k="actual" />
            {belowMin && <p className="text-xs mt-1" style={{ color:"#B45309" }}>Below the minimum of {booking!.minimumCases} — you can flag this case for refund review after saving.</p>}
          </div>

          <div>
            <span className={lbl} style={{ color:"#6B7280" }}>Case types *</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Case types">
              {allTypes.map(t => {
                const on = types.includes(t);
                return (
                  <button key={t} type="button" aria-pressed={on} onClick={() => toggleType(t)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold border"
                    style={{ borderColor: on ? "#1A3A6B" : "#E8EAED", background: on ? "#EEF2FF" : "white", color: on ? "#1A3A6B" : "#6B7280" }}>
                    {t}
                  </button>
                );
              })}
            </div>
            <Err k="types" />
          </div>

          <div>
            <label htmlFor="rcl-by" className={lbl} style={{ color:"#6B7280" }}>Reported by (instructor) *</label>
            <input id="rcl-by" className={cls} maxLength={120} style={{ borderColor: errors.reportedBy ? "#DC2626" : "#E8EAED" }}
              value={reportedBy} onChange={e => { setReportedBy(e.target.value); setErrors(p => ({ ...p, reportedBy: "" })); }} />
            <Err k="reportedBy" />
          </div>

          <div>
            <label htmlFor="rcl-notes" className={lbl} style={{ color:"#6B7280" }}>Notes</label>
            <textarea id="rcl-notes" rows={3} maxLength={2000} className={cls} style={{ borderColor:"#E8EAED",resize:"none" }}
              value={notes} onChange={e => setNotes(e.target.value)} />
            <p className="text-xs mt-1 text-right" style={{ color:"#9CA3AF" }}>{notes.length} / 2000</p>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold border" style={{ borderColor:"#E8EAED",color:"#6B7280" }}>Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: saving ? "#9CA3AF" : "#C9A84C", color:"#0C1B33" }}>
              {saving ? "Saving…" : "Save case log"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
