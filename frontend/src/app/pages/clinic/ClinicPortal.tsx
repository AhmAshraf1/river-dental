import { useState } from "react";
import { CheckCircle2, AlertCircle, Send, Shield, RefreshCw } from "lucide-react";
import { Link } from "react-router";
import { useApi, apiCall } from "../../../hooks/useApi";

const CASE_TYPE_OPTIONS = [
  "Single Implant", "Multiple Implants", "All-on-4", "All-on-6",
  "Sinus Lift", "Bone Graft", "Perio Surgery", "Crown Lengthening",
  "Oral Surgery", "Complex Extraction", "Other",
];

interface CaseEntry {
  caseCount: string;
  caseTypes: string;
  notes:     string;
}

export default function ClinicPortal() {
  // Load real bookings assigned to this clinic instructor
  const { data: clinicBookings, loading, error, refetch } = useApi<any[]>("/case-logs/clinic-bookings");

  // One active submission at a time — selected booking
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [entry,             setEntry             ] = useState<CaseEntry>({ caseCount: "", caseTypes: "", notes: "" });
  const [supervisorSig,     setSupervisorSig     ] = useState("");
  const [submitting,        setSubmitting        ] = useState(false);
  const [submitted,         setSubmitted         ] = useState(false);
  const [formErrors,        setFormErrors        ] = useState<string[]>([]);
  const [submitError,       setSubmitError       ] = useState<string | null>(null);

  const selectedBooking = (clinicBookings ?? []).find(b => b.bookingId === selectedBookingId);

  const handleSelectBooking = (bookingId: string) => {
    setSelectedBookingId(bookingId);
    setEntry({ caseCount: "", caseTypes: "", notes: "" });
    setSupervisorSig("");
    setFormErrors([]);
    setSubmitError(null);
    setSubmitted(false);
  };

  const handleSubmit = async () => {
    if (!selectedBooking) return;

    const errors: string[] = [];
    if (!entry.caseCount) errors.push("Total cases performed is required.");
    else if (isNaN(Number(entry.caseCount)) || Number(entry.caseCount) < 0)
      errors.push("Case count must be a valid number.");
    if (!entry.caseTypes) errors.push("Case types performed is required.");
    if (!supervisorSig.trim()) errors.push("Supervisor/instructor signature is required.");

    if (errors.length > 0) { setFormErrors(errors); return; }
    setFormErrors([]);
    setSubmitError(null);
    setSubmitting(true);

    const res = await apiCall("POST", "/case-logs", {
      booking_id:     selectedBooking.bookingId,
      program_title:  selectedBooking.programTitle,
      destination:    selectedBooking.destination,
      instructor:     selectedBooking.instructor,
      expected_cases: selectedBooking.expectedCases ?? selectedBooking.minimumCases ?? 1,
      actual_cases:   Number(entry.caseCount),
      case_types:     [entry.caseTypes],
      notes:          entry.notes || null,
    });

    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error ?? "Submission failed. Please try again.");
      return;
    }

    setSubmitted(true);
    refetch(); // Refresh the booking list so the submitted badge appears
  };

  // Loading / error states
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#F5F7FA" }}>
      <p className="text-sm" style={{ color: "#9CA3AF" }}>Loading your assigned bookings…</p>
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: "#F5F7FA" }}>
      <div className="max-w-sm text-center">
        <AlertCircle size={32} className="mx-auto mb-3" style={{ color: "#DC2626" }} />
        <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>Could not load bookings</p>
        <p className="text-sm mb-4" style={{ color: "#6B7280" }}>{error}</p>
        <button onClick={refetch} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold mx-auto"
          style={{ background: "#0C1B33", color: "white" }}>
          <RefreshCw size={13} /> Retry
        </button>
      </div>
    </div>
  );

  //  Success state 
  if (submitted && selectedBooking) return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16" style={{ background: "#F5F7FA" }}>
      <div className="max-w-md text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: "#16A34A15" }}>
          <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
        </div>
        <h2 className="mb-3" style={{ color: "#0C1B33", fontSize: "1.5rem", fontWeight: 700 }}>Submission Complete</h2>
        <p className="text-sm mb-6" style={{ color: "#6B7280" }}>
          Case report for <strong>{selectedBooking.programTitle}</strong> has been submitted to RIVER Dental HQ.
          Admin will review and confirm within 24–48 hours.
        </p>
        <div className="p-4 rounded-xl border text-left mb-6" style={{ background: "white", borderColor: "#E8EAED" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Submitted Summary</p>
          {[
            { label: "Dentist",     val: selectedBooking.dentistName   },
            { label: "Program",     val: selectedBooking.programTitle  },
            { label: "Cases",       val: `${entry.caseCount} cases`    },
            { label: "Case Types",  val: entry.caseTypes               },
          ].map(r => (
            <div key={r.label} className="flex justify-between py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
              <span style={{ color: "#6B7280" }}>{r.label}</span>
              <span style={{ color: "#0C1B33", fontWeight: 600 }}>{r.val}</span>
            </div>
          ))}
          <div className="pt-2 text-xs" style={{ color: "#9CA3AF" }}>
            Signed by: <strong style={{ color: "#0C1B33" }}>{supervisorSig}</strong>
          </div>
        </div>
        <div className="flex gap-3 justify-center">
          <button onClick={() => { setSubmitted(false); setSelectedBookingId(null); }}
            className="px-5 py-2.5 rounded-lg text-sm font-semibold border"
            style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
            Submit Another
          </button>
          <Link to="/login" className="px-5 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#0C1B33", color: "white" }}>
            Back to Portal
          </Link>
        </div>
      </div>
    </div>
  );

  // Main layout
  return (
    <div className="min-h-screen" style={{ background: "#F5F7FA" }}>
      {/* Header */}
      <header className="bg-white border-b px-6 h-16 flex items-center justify-between" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded flex items-center justify-center font-bold text-sm"
            style={{ background: "#0C1B33", color: "#C9A84C" }}>RD</div>
          <span className="font-semibold text-sm" style={{ color: "#0C1B33" }}>RIVER Dental — Clinic Instructor Portal</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: "#9CA3AF" }}>
          <Shield size={12} /> Secure Portal
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-6">
          <h1 className="mb-1" style={{ color: "#0C1B33", fontSize: "1.5rem", fontWeight: 700 }}>Case Submission Form</h1>
          <p className="text-sm" style={{ color: "#6B7280" }}>
            Select a booking below and submit the case report. Admin will review and confirm within 48 hours.
          </p>
        </div>

        {/* Booking selector */}
        {(clinicBookings ?? []).length === 0 ? (
          <div className="bg-white rounded-2xl border p-8 text-center" style={{ borderColor: "#E8EAED" }}>
            <AlertCircle size={28} className="mx-auto mb-3" style={{ color: "#9CA3AF" }} />
            <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>No assigned bookings found</p>
            <p className="text-sm" style={{ color: "#6B7280" }}>
              Bookings are assigned when your name matches the instructor field. Contact the admin team if you expect to see bookings here.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>
                Select a Booking to Submit
              </p>
              <div className="space-y-3">
                {(clinicBookings ?? []).map((b: any) => (
                  <button key={b.bookingId}
                    onClick={() => !b.submitted && handleSelectBooking(b.bookingId)}
                    disabled={b.submitted}
                    className="w-full text-left p-4 rounded-xl border transition-all"
                    style={{
                      borderColor:  selectedBookingId === b.bookingId ? "#0C1B33" : "#E8EAED",
                      background:   b.submitted ? "#F8F9FB" : selectedBookingId === b.bookingId ? "#FFFDF5" : "white",
                      opacity:      b.submitted ? 0.7 : 1,
                      cursor:       b.submitted ? "not-allowed" : "pointer",
                    }}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-sm mb-0.5" style={{ color: "#0C1B33" }}>{b.dentistName}</p>
                        <p className="text-xs mb-1" style={{ color: "#6B7280" }}>{b.programTitle} · {b.destination}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{b.dates}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        {b.submitted ? (
                          <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                            style={{ background: "#16A34A15", color: "#16A34A" }}>
                            ✓ Submitted
                          </span>
                        ) : (
                          <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                            style={{ background: "#FEF3C7", color: "#D97706" }}>
                            Pending
                          </span>
                        )}
                        <span className="text-xs" style={{ color: "#9CA3AF" }}>
                          Min. {b.minimumCases} cases
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Case form (only shows when a booking is selected) */}
            {selectedBooking && !selectedBooking.submitted && (
              <>
                {/* Program Info */}
                <div className="bg-white rounded-2xl border p-5 mb-5" style={{ borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Program Information</p>
                  <div className="grid md:grid-cols-2 gap-3">
                    {[
                      { label: "Instructor",   val: selectedBooking.instructor   },
                      { label: "Clinic",       val: selectedBooking.clinic       },
                      { label: "Program",      val: selectedBooking.programTitle },
                      { label: "Cohort Dates", val: selectedBooking.dates        },
                    ].map((r) => (
                      <div key={r.label} className="flex gap-2 text-sm">
                        <span style={{ color: "#9CA3AF", minWidth: 80 }}>{r.label}:</span>
                        <span style={{ color: "#0C1B33", fontWeight: 600 }}>{r.val ?? "—"}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Error Summary */}
                {(formErrors.length > 0 || submitError) && (
                  <div className="p-4 rounded-xl border mb-5 flex gap-3" style={{ background: "#FEF2F2", borderColor: "#FECACA" }}>
                    <AlertCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#DC2626" }} />
                    <div>
                      <p className="text-sm font-semibold mb-1" style={{ color: "#DC2626" }}>Please fix the following:</p>
                      {[...formErrors, ...(submitError ? [submitError] : [])].map((e) => (
                        <p key={e} className="text-xs" style={{ color: "#EF4444" }}>• {e}</p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Case Entry for selected dentist */}
                <div className="bg-white rounded-2xl border p-5 mb-5"
                  style={{
                    borderColor: entry.caseCount && Number(entry.caseCount) < (selectedBooking.minimumCases ?? 0)
                      ? "#FECACA" : "#E8EAED",
                  }}>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="font-bold" style={{ color: "#0C1B33" }}>{selectedBooking.dentistName}</p>
                      <p className="text-xs" style={{ color: "#9CA3AF" }}>{selectedBooking.dentistEmail}</p>
                    </div>
                    {entry.caseCount && Number(entry.caseCount) < (selectedBooking.minimumCases ?? 0) && (
                      <div className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full"
                        style={{ background: "#FEF2F2", color: "#DC2626" }}>
                        <AlertCircle size={11} /> Below minimum ({selectedBooking.minimumCases} cases)
                      </div>
                    )}
                    {entry.caseCount && Number(entry.caseCount) >= (selectedBooking.minimumCases ?? 0) && (
                      <div className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full"
                        style={{ background: "#F0FDF4", color: "#16A34A" }}>
                        <CheckCircle2 size={11} /> Meets minimum
                      </div>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>
                        Total Cases Performed *
                      </label>
                      <input type="number" min={0}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                        style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                        value={entry.caseCount}
                        onChange={(e) => setEntry(p => ({ ...p, caseCount: e.target.value }))}
                        placeholder="e.g. 8" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5" style={{ color: "#374151" }}>
                        Case Types Performed *
                      </label>
                      <select
                        className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none appearance-none"
                        style={{ borderColor: "#E8EAED", color: "#0C1B33" }}
                        value={entry.caseTypes}
                        onChange={(e) => setEntry(p => ({ ...p, caseTypes: e.target.value }))}>
                        <option value="">Select primary case type...</option>
                        {/* Pre-select from booking's case_types if available */}
                        {(selectedBooking.caseTypes ?? []).length > 0 && (
                          <optgroup label="From Program">
                            {selectedBooking.caseTypes.map((o: string) => <option key={o} value={o}>{o}</option>)}
                          </optgroup>
                        )}
                        <optgroup label="Other">
                          {CASE_TYPE_OPTIONS.filter(o => !(selectedBooking.caseTypes ?? []).includes(o))
                            .map((o) => <option key={o} value={o}>{o}</option>)}
                        </optgroup>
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
                        onChange={(e) => setEntry(p => ({ ...p, notes: e.target.value }))}
                        placeholder="Any relevant observations, complications, or comments..." />
                    </div>
                  </div>
                </div>

                {/* Supervisor Signature */}
                <div className="bg-white rounded-2xl border p-5 mb-6" style={{ borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>
                    Instructor / Supervisor Signature
                  </p>
                  <p className="text-xs mb-3" style={{ color: "#6B7280" }}>
                    By typing your full name, you confirm that the case counts and information above are accurate to the best of your knowledge.
                  </p>
                  <input
                    className="w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]"
                    style={{ borderColor: "#E8EAED", color: "#0C1B33", fontStyle: "italic" }}
                    value={supervisorSig}
                    onChange={(e) => setSupervisorSig(e.target.value)}
                    placeholder="Full name as digital signature..." />
                  {supervisorSig && (
                    <p className="text-xs mt-2" style={{ color: "#9CA3AF" }}>
                      Signed: <span style={{ color: "#0C1B33", fontWeight: 600, fontStyle: "italic" }}>{supervisorSig}</span>
                      {" "}— {new Date().toLocaleDateString()}
                    </p>
                  )}
                </div>

                {/* Submit */}
                <button onClick={handleSubmit} disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold transition-all hover:opacity-90"
                  style={{ background: submitting ? "#9CA3AF" : "#0C1B33", color: "white" }}>
                  <Send size={16} />
                  {submitting ? "Submitting…" : "Submit Case Report to RIVER Dental HQ"}
                </button>
                <p className="text-center text-xs mt-3" style={{ color: "#9CA3AF" }}>
                  Once submitted, admin will review within 24–48 hours. You'll be notified by email of confirmation.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}