"use client";

import * as React from "react";
import AppModal from "./AppModal";

export interface ReasonDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: React.ReactNode;
  label?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  confirmLabel?: string;
  destructive?: boolean;
  /** Receives the trimmed text. May be async; the dialog is busy until it settles. */
  onConfirm: (text: string) => void | Promise<void>;
}

export default function ReasonDialog({
  open, onClose, title, message, label = "Reason", placeholder, required = false,
  maxLength = 500, confirmLabel = "Confirm", destructive = false, onConfirm,
}: ReasonDialogProps) {
  const [text, setText] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => { if (open) { setText(""); setError(null); setBusy(false); } }, [open]);

  const submit = async () => {
    if (busy) return;
    const trimmed = text.trim();
    if (required && !trimmed) { setError("A reason is required."); return; }
    if (trimmed.length > maxLength) { setError(`Must be ${maxLength} characters or fewer.`); return; }
    setBusy(true);
    try { await onConfirm(trimmed); } finally { setBusy(false); }
  };

  return (
    <AppModal
      open={open} onClose={onClose} title={title} size="sm" dirty={text.length > 0} busy={busy}
      footer={({ requestClose }) => (
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" onClick={requestClose} disabled={busy}
            className="px-5 py-2 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
          <button type="button" onClick={submit} disabled={busy}
            className="px-5 py-2 rounded-lg text-sm font-semibold"
            style={{ background: busy ? "#9CA3AF" : destructive ? "#DC2626" : "#0C1B33", color: "white" }}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      )}
    >
      {message ? <p className="text-sm mb-4" style={{ color: "#4B5563" }}>{message}</p> : null}
      <label htmlFor="reason-dialog-text" className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: "#6B7280" }}>
        {label}{required ? " *" : " (optional)"}
      </label>
      <textarea
        id="reason-dialog-text" rows={4} maxLength={maxLength} value={text} placeholder={placeholder}
        aria-invalid={!!error}
        onChange={(e) => { setText(e.target.value); if (error) setError(null); }}
        className="w-full px-3 py-2.5 rounded-lg border text-sm outline-none focus:border-[#1A3A6B]"
        style={{ borderColor: error ? "#EF4444" : "#E8EAED", color: "#0C1B33", resize: "none" }}
      />
      <div className="flex justify-between items-start mt-1">
        {error ? <p role="alert" className="text-xs" style={{ color: "#EF4444" }}>{error}</p> : <span />}
        <p className="text-xs ml-2 shrink-0" style={{ color: "#9CA3AF" }}>{text.length} / {maxLength}</p>
      </div>
    </AppModal>
  );
}
