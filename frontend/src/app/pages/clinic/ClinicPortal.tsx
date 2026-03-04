import { useState } from "react";
import { CheckCircle2, AlertCircle, Send, Shield } from "lucide-react";
import { CLINIC_SUBMISSION } from "../../data/mockData";
import { Link } from "react-router";

interface CaseEntry {
  name: string;
  caseCount: string;
  caseTypes: string;
  notes: string;
}

const CASE_TYPE_OPTIONS = [
  "Single Implant", "Multiple Implants", "All-on-4", "All-on-6",
  "Sinus Lift", "Bone Graft", "Perio Surgery", "Crown Lengthening",
  "Oral Surgery", "Complex Extraction", "Other",
];

export default function ClinicPortal() {
  const sub = CLINIC_SUBMISSION;
  const [entries, setEntries] = useState<CaseEntry[]>(
    sub.dentists.map((d) => ({ name: d.name, caseCount: String(d.cases), caseTypes: "", notes: "" }))
  );
  const [supervisorSig, setSupervisorSig] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const updateEntry = (i: number, field: keyof CaseEntry, val: string) => {
    setEntries((prev) => {
      const next = [...prev];
      next[i] = { ...next[i], [field]: val };
      return next;
    });
  };

  const handleSubmit = () => {
    const errors: string[] = [];
    entries.forEach((e, i) => {
      if (!e.caseCount) errors.push(`Case count required for ${e.name}`);
      if (!e.caseTypes) errors.push(`Case types required for ${e.name}`);
    });
    if (!supervisorSig.trim()) errors.push("Supervisor/instructor signature required");
    if (errors.length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors([]);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 py-16" style={{ background: "#F5F7FA" }}>
        <div className="max-w-md text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: "#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
          </div>
          <h2 className="mb-3" style={{ color: "#0C1B33", fontSize: "1.5rem", fontWeight: 700 }}>Submission Complete</h2>
          <p className="text-sm mb-6" style={{ color: "#6B7280" }}>
            Case reports for <strong>{sub.program}</strong> have been submitted to RIVER Dental HQ. Admin will review and confirm within 24–48 hours.
          </p>
          <div className="p-4 rounded-xl border text-left mb-6" style={{ background: "white", borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Submitted Summary</p>
            {entries.map((e) => (
              <div key={e.name} className="flex justify-between py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#6B7280" }}>{e.name}</span>
                <span style={{ color: "#0C1B33", fontWeight: 600 }}>{e.caseCount} cases</span>
              </div>
            ))}
            <div className="pt-2 text-xs" style={{ color: "#9CA3AF" }}>Signed by: <strong style={{ color: "#0C1B33" }}>{supervisorSig}</strong></div>
          </div>
          <Link to="/login" className="px-5 py-2.5 rounded-lg text-sm font-semibold" style={{ background: "#0C1B33", color: "white" }}>
            Back to Portal Selection
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#F5F7FA" }}>
      {/* Header */}
      <header className="bg-white border-b px-6 h-16 flex items-center justify-between" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded flex items-center justify-center font-bold text-sm" style={{ background: "#0C1B33", color: "#C9A84C" }}>AC</div>
          <span className="font-semibold text-sm" style={{ color: "#0C1B33" }}> RIVER Dental — Clinic Instructor Portal</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: "#9CA3AF" }}>
          <Shield size={12} />
          Secure Portal
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-10">
        {/* Title */}
        <div className="mb-6">
          <h1 className="mb-1" style={{ color: "#0C1B33", fontSize: "1.5rem", fontWeight: 700 }}>Case Submission Form</h1>
          <p className="text-sm" style={{ color: "#6B7280" }}>
            Submit case reports for your cohort. Admin will review and confirm counts within 48 hours.
          </p>
        </div>

        {/* Program Info Card */}
        <div className="bg-white rounded-2xl border p-5 mb-5" style={{ borderColor: "#E8EAED" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Program Information</p>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              { label: "Instructor", val: sub.instructor },
              { label: "Clinic", val: sub.clinic },
              { label: "Program", val: sub.program },
              { label: "Cohort Dates", val: sub.cohortDate },
            ].map((r) => (
              <div key={r.label} className="flex gap-2 text-sm">
                <span style={{ color: "#9CA3AF", minWidth: 80 }}>{r.label}:</span>
                <span style={{ color: "#0C1B33", fontWeight: 600 }}>{r.val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Error Summary */}
        {formErrors.length > 0 && (
          <div className="p-4 rounded-xl border mb-5 flex gap-3" style={{ background: "#FEF2F2", borderColor: "#FECACA" }}>
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#DC2626" }} />
            <div>
              <p className="text-sm font-semibold mb-1" style={{ color: "#DC2626" }}>Please fix the following:</p>
              <ul className="space-y-0.5">
                {formErrors.map((e) => (
                  <li key={e} className="text-xs" style={{ color: "#EF4444" }}>• {e}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Case Entries */}
        <div className="space-y-4 mb-5">
          {entries.map((entry, i) => {
            const originalDentist = sub.dentists[i];
            const isUnder = Number(entry.caseCount) < originalDentist.cases;

            return (
              <div
                key={entry.name}
                className="bg-white rounded-2xl border p-5"
                style={{ borderColor: isUnder ? "#FECACA" : "#E8EAED" }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="font-bold" style={{ color: "#0C1B33" }}>{entry.name}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>Participant #{i + 1}</p>
                  </div>
                  {isUnder && Number(entry.caseCount) > 0 && (
                    <div className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full" style={{ background: "#FEF2F2", color: "#DC2626" }}>
                      <AlertCircle size={11} /> Below expected
                    </div>
                  )}
                  {!isUnder && Number(entry.caseCount) > 0 && (
                    <div className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full" style={{ background: "#F0FDF4", color: "#16A34A" }}>
                      <CheckCircle2 size={11} /> Meets minimum
                    </div>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>
                      Total Cases Performed *
                    </label>
                    <input
                      type="number"
                      className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                      style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                      value={entry.caseCount}
                      onChange={(e) => updateEntry(i, "caseCount", e.target.value)}
                      placeholder="e.g. 8"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>
                      Case Types Performed *
                    </label>
                    <select
                      className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none appearance-none"
                      style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                      value={entry.caseTypes}
                      onChange={(e) => updateEntry(i, "caseTypes", e.target.value)}
                    >
                      <option value="">Select primary case type...</option>
                      {CASE_TYPE_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>
                      Notes / Observations
                    </label>
                    <textarea
                      className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none"
                      style={{ borderColor: "#E8EAED", color: "#0C1B33", resize: "none" }}
                      rows={2}
                      value={entry.notes}
                      onChange={(e) => updateEntry(i, "notes", e.target.value)}
                      placeholder="Any relevant observations, complications, or comments..."
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Supervisor Signature */}
        <div className="bg-white rounded-2xl border p-5 mb-6" style={{ borderColor: "#E8EAED" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Instructor / Supervisor Signature</p>
          <p className="text-xs mb-3" style={{ color: "#6B7280" }}>
            By typing your full name, you confirm that the case counts and information above are accurate to the best of your knowledge.
          </p>
          <input
            className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
            style={{ borderColor: "#E8EAED", color: "#0C1B33", fontStyle: "italic" }}
            value={supervisorSig}
            onChange={(e) => setSupervisorSig(e.target.value)}
            placeholder="Full name as digital signature..."
          />
          {supervisorSig && (
            <p className="text-xs mt-2" style={{ color: "#9CA3AF" }}>
              Signed: <span style={{ color: "#0C1B33", fontWeight: 600, fontStyle: "italic" }}>{supervisorSig}</span> — {new Date().toLocaleDateString()}
            </p>
          )}
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold transition-all hover:opacity-90"
          style={{ background: "#0C1B33", color: "white" }}
        >
          <Send size={16} />
          Submit Case Report to RIVER Dental HQ
        </button>
        <p className="text-center text-xs mt-3" style={{ color: "#9CA3AF" }}>
          Once submitted, admin will review within 24–48 hours. You'll be notified by email of confirmation.
        </p>
      </div>
    </div>
  );
}
