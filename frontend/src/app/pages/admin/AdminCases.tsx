import { useState } from "react";
import { CheckCircle2, AlertTriangle, Eye, HelpCircle } from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";
import RecordCaseLogModal from "./RecordCaseLogModal";


// Added awaiting_submission
const STATUS_STYLES: Record<string, { bg: string; text: string; icon: React.ElementType }> = {
  awaiting_submission:  { bg: "#F3F4F6",   text: "#9CA3AF", icon: HelpCircle  },
  admin_confirmed:      { bg: "#16A34A15", text: "#16A34A", icon: CheckCircle2  },
  instructor_submitted: { bg: "#EFF6FF",   text: "#2563EB", icon: Eye           },
  refund_flagged:       { bg: "#FEF2F2",   text: "#DC2626", icon: AlertTriangle },
};

export default function AdminCases() {
  const [selected,   setSelected  ] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const { data: cases, loading, refetch } = useApi<any[]>("/case-logs");
  const { data: certs, refetch: refetchCerts } = useApi<any[]>("/certificates");
  const [certMsg, setCertMsg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const selectedCase = (cases ?? []).find((c) => c.id === selected);
  const selectedCert = (certs ?? []).find((c) => c.case_log_id === selected);

  // Direct-to-Storage upload: signed URL from API, then attach the path
  const uploadCertificate = async (certId: string, file: File) => {
    setCertMsg(null);
    if (file.type !== "application/pdf") { setCertMsg("Please choose a PDF file."); return; }
    if (file.size > 5 * 1024 * 1024)     { setCertMsg("PDF must be 5MB or smaller."); return; }
    setProcessing(certId);
    try {
      const signed = await apiCall("POST", `/certificates/${certId}/upload-url`, { size: file.size });
      if (!signed.ok) throw new Error(signed.error ?? "Could not prepare upload");
      const up = await supabase.storage.from("certificates")
        .uploadToSignedUrl(signed.data.path, signed.data.token, file, { contentType: "application/pdf" });
      if (up.error) throw new Error(up.error.message);
      const attach = await apiCall("PUT", `/certificates/${certId}/pdf`, { path: signed.data.path });
      if (!attach.ok) throw new Error(attach.error ?? "Could not attach PDF");
      setCertMsg("Certificate uploaded and the dentist has been notified.");
      refetchCerts();
    } catch (e: any) {
      setCertMsg(e.message ?? "Upload failed");
    } finally {
      setProcessing(null);
    }
  };

  const createCertRecord = async (c: any) => {
    setCertMsg(null);
    const res = await apiCall("POST", "/certificates", { booking_id: c.booking_id, case_log_id: c.id });
    if (res.ok) { refetchCerts(); setCertMsg("Certificate record created. Upload the PDF next."); }
    else setCertMsg(res.error ?? "Could not create the certificate record.");
  };

  const viewCertificate = async (certId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${API}/certificates/${certId}/pdf-url`, {
      headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
    });
    if (res.ok) window.open((await res.json()).url, "_blank", "noopener");
    else setCertMsg("Could not open the certificate.");
  };

  const confirm = async (id: string) => {
    setProcessing(id);
    setActionError(null);
    const res = await apiCall("PUT", `/case-logs/${id}/confirm`);
    if (res.ok) { refetch(); refetchCerts(); setSelected(null); }
    else setActionError(res.error ?? "Could not confirm this case log.");
    setProcessing(null);
  };

  const flag = async (id: string) => {
    setProcessing(id);
    setActionError(null);
    const res = await apiCall("PUT", `/case-logs/${id}/flag`);
    if (res.ok) { refetch(); setSelected(null); }
    else setActionError(res.error ?? "Could not flag this case log.");
    setProcessing(null);
  };

  if (loading) return <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading case logs…</div>;

  const total     = (cases ?? []).length;
  const confirmed = (cases ?? []).filter((c) => c.status === "admin_confirmed").length;
  const submitted = (cases ?? []).filter((c) => c.status === "instructor_submitted").length;
  const flagged   = (cases ?? []).filter((c) => c.refundFlag).length;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Case Tracking</h2>
          <p className="text-sm" style={{ color: "#9CA3AF" }}>Record instructor-reported case logs, then confirm or flag for refund review.</p>
        </div>
        <button type="button" onClick={() => setRecording(true)}
          className="px-4 py-2.5 min-h-10 lg:min-h-0 rounded-xl text-sm font-bold whitespace-nowrap" style={{ background:"#C9A84C",color:"#0C1B33" }}>
          + Record case log
        </button>
      </div>
      {actionError && <div role="alert" className="px-4 py-3 rounded-xl text-sm mb-5" style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>{actionError}</div>}
      {recording && <RecordCaseLogModal onClose={() => setRecording(false)} onSaved={() => { setRecording(false); refetch(); }} />}

      {/* Stats */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Case Records",   val: total,     color: "#0C1B33" },
          { label: "Admin Confirmed",      val: confirmed, color: "#16A34A" },
          { label: "Instructor Submitted", val: submitted, color: "#2563EB" },
          { label: "Refund Flagged",       val: flagged,   color: "#DC2626" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Table */}
        <div className="flex-1 min-w-0 bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Dentist", "Program", "Location", "Expected", "Actual", "Instructor", "Status"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(cases ?? []).map((c: any) => {
                  const ss     = STATUS_STYLES[c.status] ?? { bg: "#F3F4F6", text: "#9CA3AF", icon: Eye };
                  const Icon   = ss.icon;
                  const isUnder  = c.actualCases !== null && c.actualCases < c.expectedCases;
                  const isSelected = selected === c.id;
                  return (
                    <tr key={c.id} className="border-t cursor-pointer transition-colors"
                      style={{ borderColor: "#F3F4F6", background: isSelected ? "#FFFDF5" : "white" }}
                      onClick={() => setSelected(isSelected ? null : c.id)}>
                      <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{c.dentist}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.program}</td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.destination}</td>
                      <td className="px-4 py-3.5 text-center font-semibold" style={{ color: "#0C1B33" }}>{c.expectedCases}</td>
                      <td className="px-4 py-3.5 text-center font-bold"
                        style={{ color: c.actualCases === null ? "#9CA3AF" : isUnder ? "#DC2626" : "#16A34A" }}>
                        {c.actualCases ?? "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs" style={{ color: "#6B7280" }}>{c.instructor}</td>
                      <td className="px-4 py-3.5">
                        <span className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-semibold w-fit"
                          style={{ background: ss.bg, color: ss.text }}>
                          <Icon size={11} />{c.status?.replace(/_/g, " ")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail Panel */}
        {selectedCase && (
          <div className="w-full lg:w-72 flex-shrink-0 bg-white rounded-2xl border p-5" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Case Detail</p>
            <p className="text-sm font-bold mb-0.5" style={{ color: "#0C1B33" }}>{selectedCase.dentist}</p>
            <p className="text-xs mb-4" style={{ color: "#9CA3AF" }}>{selectedCase.program}</p>
            {[
              { label: "Destination",    val: selectedCase.destination   },
              { label: "Instructor",     val: selectedCase.instructor    },
              { label: "Expected Cases", val: selectedCase.expectedCases },
              { label: "Actual Cases",   val: selectedCase.actualCases ?? "—" },
              { label: "Submitted",      val: selectedCase.submittedAt ? new Date(selectedCase.submittedAt).toLocaleDateString() : "Not yet" },
            ].map((r) => (
              <div key={r.label} className="flex justify-between py-1.5 text-xs border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                <span className="text-right break-words min-w-0" style={{ color: "#0C1B33", fontWeight: 500 }}>{String(r.val)}</span>
              </div>
            ))}
            {(selectedCase.caseTypes ?? []).length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold mb-2" style={{ color: "#9CA3AF" }}>Case Types</p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCase.caseTypes.map((ct: string) => (
                    <span key={ct} className="text-xs px-2 py-0.5 rounded-full" style={{ background: "#0E749015", color: "#0E7490" }}>{ct}</span>
                  ))}
                </div>
              </div>
            )}
            {selectedCase.notes && (
              <div className="mt-3 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                <p className="font-semibold mb-1" style={{ color: "#374151" }}>Notes</p>
                {selectedCase.notes}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2">
              {selectedCase.status === "instructor_submitted" && !selectedCase.refundFlag && (
                <button onClick={() => confirm(selectedCase.id)} disabled={processing === selectedCase.id}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                  style={{ background: "#16A34A", color: "white" }}>
                  <CheckCircle2 size={12} /> {processing === selectedCase.id ? "Confirming…" : "Confirm Case Count"}
                </button>
              )}
              {selectedCase.actualCases !== null &&
               selectedCase.actualCases < selectedCase.expectedCases &&
               !selectedCase.refundFlag && (
                <button onClick={() => flag(selectedCase.id)} disabled={processing === selectedCase.id}
                  className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold w-full"
                  style={{ background: "#FEF2F2", color: "#DC2626" }}>
                  <AlertTriangle size={12} /> {processing === selectedCase.id ? "Flagging…" : "Flag for Refund Review"}
                </button>
              )}
              {selectedCase.status === "admin_confirmed" && selectedCert && (
                <div className="p-3 rounded-xl text-xs" style={{ background: "#F8F9FB", border: "1px solid #E8EAED" }}>
                  <p className="font-semibold mb-2" style={{ color: "#374151" }}>
                    Certificate: {selectedCert.pdf_url ? "uploaded" : "awaiting PDF"}
                  </p>
                  <label className="flex items-center justify-center py-2 rounded-lg text-xs font-semibold w-full cursor-pointer"
                    style={{ background: "#0C1B33", color: "white", opacity: processing === selectedCert.id ? 0.6 : 1 }}>
                    {processing === selectedCert.id ? "Uploading…" : selectedCert.pdf_url ? "Replace PDF" : "Upload Certificate PDF"}
                    <input type="file" accept="application/pdf" className="hidden"
                      disabled={processing === selectedCert.id}
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadCertificate(selectedCert.id, f); e.target.value = ""; }} />
                  </label>
                  {selectedCert.pdf_url && (
                    <button onClick={() => viewCertificate(selectedCert.id)} className="mt-2 w-full py-1.5 rounded-lg text-xs font-semibold"
                      style={{ background: "#EFF6FF", color: "#2563EB" }}>View current PDF</button>
                  )}
                  {certMsg && <p className="mt-2" style={{ color: "#6B7280" }}>{certMsg}</p>}
                </div>
              )}
              {selectedCase.status === "admin_confirmed" && !selectedCert && selectedCase.booking_id && (
                <button onClick={() => createCertRecord(selectedCase)}
                  className="py-2 rounded-lg text-xs font-semibold w-full" style={{ background: "#EFF6FF", color: "#2563EB" }}>
                  Create certificate record
                </button>
              )}
              {selectedCase.refundFlag && (
                <div className="p-3 rounded-xl text-xs" style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}>
                  <p className="font-semibold mb-1">⚠ Refund Flag Active</p>
                  <p>Deadline: {selectedCase.refundDeadline}</p>
                  <p>Payout by: {selectedCase.payoutDeadline}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}