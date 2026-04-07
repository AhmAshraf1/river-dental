import { useState } from "react";
import { ArrowRight, ArrowLeft, CheckCircle2, X } from "lucide-react";
import { isRequired, isValidEmail, isValidName, isValidPhone } from "../../../lib/validation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

const DSO_STEPS = ["Organization Info", "Training Needs", "Logistics", "Review"];

interface DSOForm {
  orgName: string;
  contactName: string;
  contactRole: string;
  email: string;
  phone: string;
  locationCount: string;
  associateCount: string;
  specialtyFocus: string;
  currentTraining: string;
  trainingGoal: string;
  timeline: string;
  budget: string;
  preferredDestination: string;
  additionalNotes: string;
}

const DSO_INITIAL: DSOForm = {
  orgName: "", contactName: "", contactRole: "", email: "", phone: "", locationCount: "",
  associateCount: "", specialtyFocus: "", currentTraining: "", trainingGoal: "",
  timeline: "", budget: "", preferredDestination: "", additionalNotes: "",
};

interface Props {
  onClose: () => void;
}

export default function DSOConsultationModal({ onClose }: Props) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<DSOForm>(DSO_INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof DSOForm, string>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const set = (field: keyof DSOForm, val: string) => {
    setForm(p => ({ ...p, [field]: val }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
  };

  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0C1B33" };
  const labelClass = "block text-sm font-semibold mb-1.5";
  const labelColor = { color: "#374151" };

  const validateStep = (currentStep: number): boolean => {
    const e: Partial<Record<keyof DSOForm, string>> = {};
    if (currentStep === 0) {
      if (!isRequired(form.orgName)) e.orgName = "Organization name is required.";
      if (!isRequired(form.contactName)) e.contactName = "Contact name is required.";
      else if (!isValidName(form.contactName)) e.contactName = "Contact name must use letters only.";
      if (!isRequired(form.contactRole)) e.contactRole = "Contact role is required.";
      if (!isRequired(form.email)) e.email = "Work email is required.";
      else if (!isValidEmail(form.email)) e.email = "Enter a valid email address.";
      if (!isRequired(form.phone)) e.phone = "Phone number is required.";
      else if (!isValidPhone(form.phone)) e.phone = "Enter a valid phone number.";
      if (!isRequired(form.locationCount)) e.locationCount = "Number of locations is required.";
      else if (Number(form.locationCount) <= 0) e.locationCount = "Locations must be greater than 0.";
    }
    if (currentStep === 1) {
      if (!isRequired(form.associateCount)) e.associateCount = "Associate count is required.";
      if (!isRequired(form.specialtyFocus)) e.specialtyFocus = "Specialty focus is required.";
      if (!isRequired(form.trainingGoal)) e.trainingGoal = "Training goal is required.";
      else if (form.trainingGoal.trim().length < 10) e.trainingGoal = "Training goal must be at least 10 characters.";
    }
    if (currentStep === 2) {
      if (!isRequired(form.timeline)) e.timeline = "Timeline is required.";
      if (!isRequired(form.budget)) e.budget = "Budget is required.";
      if (!isRequired(form.preferredDestination)) e.preferredDestination = "Preferred destination is required.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateAllRequired = (): boolean => {
    const e: Partial<Record<keyof DSOForm, string>> = {};
    if (!isRequired(form.orgName)) e.orgName = "Organization name is required.";
    if (!isRequired(form.contactName)) e.contactName = "Contact name is required.";
    else if (!isValidName(form.contactName)) e.contactName = "Contact name must use letters only.";
    if (!isRequired(form.contactRole)) e.contactRole = "Contact role is required.";
    if (!isRequired(form.email)) e.email = "Work email is required.";
    else if (!isValidEmail(form.email)) e.email = "Enter a valid email address.";
    if (!isRequired(form.phone)) e.phone = "Phone number is required.";
    else if (!isValidPhone(form.phone)) e.phone = "Enter a valid phone number.";
    if (!isRequired(form.locationCount)) e.locationCount = "Number of locations is required.";
    else if (Number(form.locationCount) <= 0) e.locationCount = "Locations must be greater than 0.";
    if (!isRequired(form.associateCount)) e.associateCount = "Associate count is required.";
    if (!isRequired(form.specialtyFocus)) e.specialtyFocus = "Specialty focus is required.";
    if (!isRequired(form.trainingGoal)) e.trainingGoal = "Training goal is required.";
    else if (form.trainingGoal.trim().length < 10) e.trainingGoal = "Training goal must be at least 10 characters.";
    if (!isRequired(form.timeline)) e.timeline = "Timeline is required.";
    if (!isRequired(form.budget)) e.budget = "Budget is required.";
    if (!isRequired(form.preferredDestination)) e.preferredDestination = "Preferred destination is required.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleDSOSubmit = async () => {
    if (!validateAllRequired()) {
      setStep(0);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
  
    try {
      const res = await fetch(`${API}/dso-consultations`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify(form),
      });
  
      const data = await res.json();
  
      if (!res.ok) {
        setSubmitError(data.error ?? "Something went wrong.");
        return;
      }
  
      setSubmitted(true);
  
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };
  
  const OptionBtn = ({ field, val, label }: { field: keyof DSOForm; val: string; label: string }) => (
    <button
      onClick={() => set(field, val)}
      className="w-full text-left px-4 py-3 rounded-xl border text-sm transition-all"
      style={{
        borderColor: form[field] === val ? "#C9A84C" : "#E8EAED",
        background: form[field] === val ? "#C9A84C10" : "white",
        color: form[field] === val ? "#0C1B33" : "#374151",
        fontWeight: form[field] === val ? 600 : 400,
      }}
    >
      {form[field] === val ? "✓ " : ""}{label}
    </button>
  );

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}>
        <div className="bg-white rounded-2xl p-10 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: "#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
          </div>
          <h2 className="mb-2" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.4rem" }}>Request Received!</h2>
          <p className="text-sm mb-2" style={{ color: "#6B7280" }}>
            Thank you, <strong>{form.contactName}</strong>. A River Dental DSO specialist will contact you at{" "}
            <span style={{ color: "#0C1B33" }}>{form.email}</span> within <strong>24 hours</strong>.
          </p>
          <p className="text-xs mb-6" style={{ color: "#9CA3AF" }}>
            Organization: {form.orgName} · Associates: {form.associateCount}
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#0C1B33", color: "white" }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b sticky top-0 bg-white z-10"
          style={{ borderColor: "#E8EAED" }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color: "#C9A84C" }}>DSO Consultation</p>
            <h2 style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.1rem" }}>Request a DSO Consultation</h2>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#9CA3AF" }}>
            <X size={20} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="px-7 pt-4 pb-2">
          <div className="flex gap-1.5">
            {DSO_STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1 }}>
                <div style={{
                  height: 4, borderRadius: 999,
                  background: i <= step ? "#C9A84C" : "#E8EAED",
                  transition: "background 0.3s",
                }} />
                <p className="text-xs mt-1.5 text-center hidden sm:block"
                  style={{ color: i === step ? "#0C1B33" : "#9CA3AF", fontWeight: i === step ? 600 : 400 }}>
                  {s}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs mt-2" style={{ color: "#9CA3AF" }}>
            Step {step + 1} of {DSO_STEPS.length} — {DSO_STEPS[step]}
          </p>
        </div>

        {/* Form Body */}
        <div className="px-7 py-5 space-y-4">

          {/* Step 0: Organization Info */}
          {step === 0 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Organization Name *</label>
                <input className={inputClass} style={inputStyle} value={form.orgName}
                  onChange={e => set("orgName", e.target.value)} placeholder="Bright Smile Group" />
                {errors.orgName && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.orgName}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} style={labelColor}>Your Name *</label>
                  <input className={inputClass} style={inputStyle} value={form.contactName}
                    onChange={e => set("contactName", e.target.value)} placeholder="Full Name" />
                  {errors.contactName && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.contactName}</p>}
                </div>
                <div>
                  <label className={labelClass} style={labelColor}>Your Role *</label>
                  <input className={inputClass} style={inputStyle} value={form.contactRole}
                    onChange={e => set("contactRole", e.target.value)} placeholder="e.g. Chief Clinical Officer" />
                  {errors.contactRole && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.contactRole}</p>}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Work Email *</label>
                <input type="email" className={inputClass} style={inputStyle} value={form.email}
                  onChange={e => set("email", e.target.value)} placeholder="you@organization.com" />
                {errors.email && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.email}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} style={labelColor}>Phone *</label>
                  <input className={inputClass} style={inputStyle} value={form.phone}
                    onChange={e => set("phone", e.target.value)} placeholder="+1 555 000 0000" />
                  {errors.phone && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.phone}</p>}
                </div>
                <div>
                  <label className={labelClass} style={labelColor}>No. of Locations *</label>
                  <input type="number" min={1} className={inputClass} style={inputStyle} value={form.locationCount}
                    onChange={e => set("locationCount", e.target.value)} placeholder="e.g. 12" />
                  {errors.locationCount && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.locationCount}</p>}
                </div>
              </div>
            </>
          )}

          {/* Step 1: Training Needs */}
          {step === 1 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Number of Associates to Train *</label>
                <div className="space-y-2 mt-1">
                  {["1–3 associates", "4–10 associates", "11–25 associates", "25+ associates"].map(o => (
                    <OptionBtn key={o} field="associateCount" val={o} label={o} />
                  ))}
                </div>
                {errors.associateCount && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.associateCount}</p>}
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Primary Clinical Specialty Focus *</label>
                <div className="space-y-2 mt-1">
                  {["Implantology", "Full-Arch Rehabilitation", "Periodontal Surgery", "Endodontics", "Mixed / Multiple Specialties"].map(o => (
                    <OptionBtn key={o} field="specialtyFocus" val={o} label={o} />
                  ))}
                </div>
                {errors.specialtyFocus && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.specialtyFocus}</p>}
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Current Training Setup</label>
                <div className="space-y-2 mt-1">
                  {["No formal training program", "In-house mentorship only", "External CE courses (non-clinical)", "Mix of internal & external"].map(o => (
                    <OptionBtn key={o} field="currentTraining" val={o} label={o} />
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Primary Training Goal</label>
                <textarea
                  className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
                  value={form.trainingGoal}
                  onChange={e => set("trainingGoal", e.target.value)}
                  placeholder="e.g. Bring all associates to independent implant placement within 6 months..."
                />
                {errors.trainingGoal && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.trainingGoal}</p>}
              </div>
            </>
          )}

          {/* Step 2: Logistics */}
          {step === 2 && (
            <>
              <div>
                <label className={labelClass} style={labelColor}>Preferred Timeline *</label>
                <div className="space-y-2 mt-1">
                  {["Within 1 month", "1–3 months", "3–6 months", "6–12 months", "Flexible / Planning stage"].map(o => (
                    <OptionBtn key={o} field="timeline" val={o} label={o} />
                  ))}
                </div>
                {errors.timeline && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.timeline}</p>}
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Estimated Budget per Associate</label>
                <div className="space-y-2 mt-1">
                  {["Under $3,000", "$3,000–$6,000", "$6,000–$10,000", "$10,000+", "To be determined"].map(o => (
                    <OptionBtn key={o} field="budget" val={o} label={o} />
                  ))}
                </div>
                {errors.budget && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.budget}</p>}
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Preferred Destination</label>
                <select
                  className={`${inputClass} appearance-none`} style={inputStyle}
                  value={form.preferredDestination}
                  onChange={e => set("preferredDestination", e.target.value)}
                >
                  <option value="">Select destination...</option>
                  {["Cairo, Egypt", "Dubai, UAE", "Marrakech, Morocco", "Istanbul, Turkey", "Kuala Lumpur, Malaysia", "No preference"].map(o => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
                {errors.preferredDestination && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.preferredDestination}</p>}
              </div>
              <div>
                <label className={labelClass} style={labelColor}>Additional Notes</label>
                <textarea
                  className={inputClass} style={{ ...inputStyle, resize: "none" }} rows={3}
                  value={form.additionalNotes}
                  onChange={e => set("additionalNotes", e.target.value)}
                  placeholder="Any scheduling constraints, compliance requirements, or specific goals..."
                />
              </div>
            </>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <>
              <p className="text-sm" style={{ color: "#6B7280" }}>
                Please review your consultation request. A River Dental DSO specialist will reach out at{" "}
                <strong style={{ color: "#0C1B33" }}>{form.email}</strong> within 24 hours.
              </p>
              <div className="rounded-xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
                {[
                  { label: "Organization",      val: form.orgName },
                  { label: "Contact",           val: `${form.contactName} — ${form.contactRole}` },
                  { label: "Email",             val: form.email },
                  { label: "Locations",         val: form.locationCount },
                  { label: "Associates",        val: form.associateCount },
                  { label: "Specialty Focus",   val: form.specialtyFocus },
                  { label: "Timeline",          val: form.timeline },
                  { label: "Budget/Associate",  val: form.budget },
                  { label: "Destination",       val: form.preferredDestination },
                ].map((r, i) => (
                  <div key={r.label} className="flex justify-between px-5 py-2.5 text-sm"
                    style={{ background: i % 2 === 0 ? "white" : "#F8F9FB", borderBottom: "1px solid #F3F4F6" }}>
                    <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                    <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val || "—"}</span>
                  </div>
                ))}
              </div>
              <div className="p-4 rounded-xl text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                By submitting, you confirm this information is accurate. River Dental will contact you within 24 hours. Your data is handled securely.
              </div>
            </>
          )}
        </div>

        {/* Navigation */}
        <div className="flex justify-between px-7 py-5 border-t sticky bottom-0 bg-white"
          style={{ borderColor: "#F3F4F6" }}>
          {step > 0 ? (
            <button
              onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
              style={{ color: "#6B7280", borderColor: "#E8EAED" }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          ) : <div />}
          {step < DSO_STEPS.length - 1 ? (
            <button
              onClick={() => {
                if (!validateStep(step)) return;
                setStep(s => s + 1);
              }}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
              style={{ background: "#C9A84C", color: "#0C1B33" }}
            >
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <button
  onClick={handleDSOSubmit}
  disabled={submitting}
  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
  style={{ background: submitting ? "#9CA3AF" : "#16A34A", color: "white" }}
>
  {submitting ? "Submitting..." : "Submit Request"}
  {!submitting && <CheckCircle2 size={14} />}
</button>
          )}
        </div>
      </div>
    </div>
  );
}