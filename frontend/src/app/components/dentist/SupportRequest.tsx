import { useState } from "react";
import { LifeBuoy, CheckCircle2 } from "lucide-react";
import AppModal from "../ui/AppModal";
import { apiCallCoded, NOT_AVAILABLE_MSG } from "../../../lib/apiCode";

const SUBJECTS = [
  { value: "booking", label: "My booking" },
  { value: "payment", label: "Payment" },
  { value: "travel", label: "Travel & visa" },
  { value: "certificate", label: "Certificate" },
  { value: "other", label: "Something else" },
] as const;
const MIN = 10, MAX = 2000;

function SupportModal({ open, onClose, bookingId }: { open: boolean; onClose: () => void; bookingId?: string }) {
  const [subject, setSubject] = useState<string>("booking");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const len = message.trim().length;
  const valid = len >= MIN && len <= MAX;

  const close = () => { onClose(); setTimeout(() => { setSent(false); setError(null); setMessage(""); setSubject("booking"); }, 200); };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null);
    const res = await apiCallCoded("POST", "/contact/support", { subject, message: message.trim(), ...(bookingId ? { bookingId } : {}) });
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(res.status === 404 || res.status === 503 ? NOT_AVAILABLE_MSG : res.error ?? "Something went wrong.");
  };

  return (
    <AppModal open={open} onClose={close} title="Need help?" size="md" busy={busy} dirty={!sent && message.length > 0}
      description={sent ? undefined : "Tell us what you need and our team will get back to you."}
      footer={({ requestClose }) => sent ? (
        <div className="flex justify-end">
          <button type="button" onClick={close} className="px-5 py-2 rounded-lg text-sm font-semibold" style={{ background: "#0C1B33", color: "white" }}>Done</button>
        </div>
      ) : (
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={requestClose} disabled={busy} className="px-5 py-2 min-h-10 rounded-lg text-sm font-semibold border disabled:opacity-50" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
          <button type="button" onClick={submit} disabled={!valid || busy} className="px-5 py-2 min-h-10 rounded-lg text-sm font-semibold disabled:opacity-50" style={{ background: "#0C1B33", color: "white" }}>
            {busy ? "Sending…" : "Send request"}
          </button>
        </div>
      )}>
      {sent ? (
        <div className="text-center py-4" role="status">
          <CheckCircle2 size={36} className="mx-auto mb-3" style={{ color: "#16A34A" }} />
          <p className="font-semibold" style={{ color: "#0C1B33" }}>Request sent</p>
          <p className="text-sm mt-1" style={{ color: "#6B7280" }}>We'll reply by email.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label htmlFor="support-subject" className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "#9CA3AF" }}>Topic</label>
            <select id="support-subject" value={subject} onChange={e => setSubject(e.target.value)} disabled={busy}
              className="w-full px-3 py-2.5 rounded-lg border text-sm bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
              {SUBJECTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="support-message" className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: "#9CA3AF" }}>Message</label>
            <textarea id="support-message" rows={5} value={message} maxLength={MAX} disabled={busy}
              onChange={e => setMessage(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border text-sm resize-y" style={{ borderColor: "#E8EAED", color: "#0C1B33" }} />
            <p className="text-xs mt-1 text-right" style={{ color: len > 0 && len < MIN ? "#DC2626" : "#9CA3AF" }}>
              {message.length}/{MAX}{len < MIN ? ` · at least ${MIN} characters` : ""}
            </p>
          </div>
          {bookingId && <p className="text-xs" style={{ color: "#9CA3AF" }}>This request will be linked to your current booking.</p>}
          {error && <p role="alert" className="text-xs p-3 rounded-lg" style={{ background: "#FEF2F2", color: "#DC2626" }}>{error}</p>}
        </div>
      )}
    </AppModal>
  );
}

export default function SupportRequest({ bookingId }: { bookingId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="p-5 rounded-xl border flex flex-wrap items-center justify-between gap-3" style={{ background: "#FFFDF5", borderColor: "#C9A84C55" }}>
        <div className="flex items-center gap-3 min-w-0">
          <LifeBuoy size={20} style={{ color: "#C9A84C", flexShrink: 0 }} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Need help?</p>
            <p className="text-xs" style={{ color: "#6B7280" }}>Questions about your booking, payment, travel or certificate.</p>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(true)}
          className="px-4 py-2 min-h-10 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]"
          style={{ background: "#0C1B33", color: "white" }}>Contact support</button>
      </div>
      <SupportModal open={open} onClose={() => setOpen(false)} bookingId={bookingId} />
    </>
  );
}
