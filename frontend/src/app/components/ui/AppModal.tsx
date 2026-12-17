"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "./utils";

export interface AppModalFooterApi {
  /** Attempt to close (respects `busy` and the `dirty` discard prompt). */
  requestClose: () => void;
}

export interface AppModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode | ((api: AppModalFooterApi) => React.ReactNode);
  size?: "sm" | "md" | "lg";
  /** When true, any close attempt asks "Discard changes?" first. */
  dirty?: boolean;
  /** When true, closing is blocked (e.g. while submitting). */
  busy?: boolean;
}

const SIZE: Record<NonNullable<AppModalProps["size"]>, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
};

export default function AppModal({
  open, onClose, title, description, children, footer, size = "md", dirty = false, busy = false,
}: AppModalProps) {
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => { if (!open) setConfirming(false); }, [open]);
  // If a submit starts while the prompt is showing, drop the prompt.
  React.useEffect(() => { if (busy) setConfirming(false); }, [busy]);

  const requestClose = React.useCallback(() => {
    if (busy) return;
    if (dirty) { setConfirming(true); return; }
    onClose();
  }, [busy, dirty, onClose]);

  const footerNode = typeof footer === "function" ? footer({ requestClose }) : footer;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) requestClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50"
          style={{ background: "rgba(12,27,51,0.6)", backdropFilter: "blur(4px)" }}
        />
        <DialogPrimitive.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          onEscapeKeyDown={(e) => {
            if (busy) { e.preventDefault(); return; }
            // Escape while the discard prompt is showing means "keep editing".
            if (confirming) { e.preventDefault(); setConfirming(false); }
          }}
          onInteractOutside={(e) => { if (busy) e.preventDefault(); }}
          className={cn(
            "fixed z-50 flex flex-col bg-white shadow-2xl outline-none overflow-hidden",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200",
            // mobile: bottom sheet, full width, up to 90vh
            "inset-x-0 bottom-0 w-full max-h-[90vh] rounded-t-2xl",
            // >=640px: centred card
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:w-[calc(100%-2rem)]",
            SIZE[size],
          )}
        >
          <div style={{ height: 4, flexShrink: 0, background: "linear-gradient(90deg,#1A3A6B,#C9A84C)" }} />

          <div className="flex items-start justify-between gap-4 px-6 py-4 border-b shrink-0" style={{ borderColor: "#E8EAED" }}>
            <div className="min-w-0">
              <DialogPrimitive.Title style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.1rem", lineHeight: 1.3 }}>
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="text-sm mt-1" style={{ color: "#6B7280" }}>
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <button
              type="button" onClick={requestClose} disabled={busy} aria-label="Close"
              className="shrink-0 rounded-md p-1 min-w-10 min-h-10 sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#C9A84C] disabled:opacity-40"
              style={{ color: "#9CA3AF" }}
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5">{children}</div>

          {footerNode ? (
            <div className="shrink-0 border-t px-6 py-4 bg-white" style={{ borderColor: "#F3F4F6" }}>{footerNode}</div>
          ) : null}

          {confirming && (
            <div className="absolute inset-0 z-10 flex items-center justify-center p-6" style={{ background: "rgba(255,255,255,0.96)" }}>
              <div role="alertdialog" aria-labelledby="appmodal-discard-title" aria-describedby="appmodal-discard-desc" className="w-full max-w-xs text-center">
                <h3 id="appmodal-discard-title" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.05rem" }}>Discard changes?</h3>
                <p id="appmodal-discard-desc" className="text-sm mt-1 mb-5" style={{ color: "#6B7280" }}>
                  You have unsaved changes that will be lost.
                </p>
                <div className="flex flex-col-reverse sm:flex-row gap-2 justify-center">
                  <button
                    type="button" onClick={() => { setConfirming(false); onClose(); }}
                    className="px-5 py-2 rounded-lg text-sm font-semibold border"
                    style={{ borderColor: "#FECACA", color: "#DC2626", background: "#FEF2F2" }}
                  >Discard</button>
                  <button
                    type="button" autoFocus onClick={() => setConfirming(false)}
                    className="px-5 py-2 rounded-lg text-sm font-semibold"
                    style={{ background: "#0C1B33", color: "white" }}
                  >Keep editing</button>
                </div>
              </div>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
