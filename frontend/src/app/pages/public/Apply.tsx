import { useState } from "react";
import { useNavigate } from "react-router";
import { CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { isRequired, isValidEmail, isValidName, isValidPhone } from "../../../lib/validation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

const STEPS = ["Personal Info", "Experience", "Learning Objectives", "Timeline & Funding", "Review"];


const PROCEDURE_OPTIONS = [
  "Implantology",
  "Endodontics",
  "Periodontal Surgery",
  "Minor Oral Surgery",
  "Restorative Dentistry",
  "Pediatric Dentistry",
  "Orthodontics",
  "Prosthodontics"
];

const DESTINATION_OPTIONS = [
  "Cairo, Egypt",
  "Dubai, UAE",
  "Marrakech, Morocco",
  "Istanbul, Turkey",
  "Kuala Lumpur, Malaysia",
  "No preference",
];

const EXPERIENCE_OPTIONS = [
  "General Dentist (<2 years)",
  "General Dentist (2–5 years)",
  "General Dentist (5+ years)",
  "Currently placing implants",
  "Advanced / Specialist",
];

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  type: "Dentist" | "DSO";
  dsoName: string;
  associateCount: string;
  experience: string;
  procedureInterest: string;
  destination: string;
  caseExpectation: string;
  timeline: string;
  funded: string;
  additionalNotes: string;
  dateStart: string;
  dateEnd: string;
  caseDescription: string;
  caseCount: string;
  budget: string;
  currency: string;
}

const INITIAL: FormData = {
  firstName: "", lastName: "", email: "", phone: "",
  country: "", state: "", type: "Dentist", dsoName: "",
  associateCount: "", experience: "", procedureInterest: "",
  destination: "", caseExpectation: "", timeline: "", funded: "", additionalNotes: "",
  dateStart: "", dateEnd: "", caseDescription: "", caseCount: "",budget: "",
  currency: "USD",
};

export default function Apply() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(INITIAL);
  const [submitted, setSubmitted] = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear]   = useState(new Date().getFullYear());

  const set = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
  };

  const validateStep = (currentStep: number): boolean => {
    const e: Partial<Record<keyof FormData, string>> = {};
    if (currentStep === 0) {
      if (!isRequired(form.firstName)) e.firstName = "First name is required.";
      else if (!isValidName(form.firstName)) e.firstName = "First name must contain letters only.";
      if (!isRequired(form.lastName)) e.lastName = "Last name is required.";
      else if (!isValidName(form.lastName)) e.lastName = "Last name must contain letters only.";
      if (!isRequired(form.email)) e.email = "Email is required.";
      else if (!isValidEmail(form.email)) e.email = "Enter a valid email address.";
      if (!isRequired(form.phone)) e.phone = "Phone number is required.";
      else if (!isValidPhone(form.phone)) e.phone = "Enter a valid phone number.";
      if (!isRequired(form.country)) e.country = "Country is required.";
      if (form.type === "DSO") {
        if (!isRequired(form.dsoName)) e.dsoName = "Organization name is required.";
        if (!isRequired(form.associateCount)) e.associateCount = "Associate count is required.";
      }
    }
    if (currentStep === 1) {
      if (!isRequired(form.experience)) e.experience = "Please select your experience.";
    }
    if (currentStep === 2) {
      if (!isRequired(form.procedureInterest)) e.procedureInterest = "Procedure is required.";
      if (!isRequired(form.caseDescription)) e.caseDescription = "Case description is required.";
      else if (form.caseDescription.trim().length < 10) e.caseDescription = "Case description must be at least 10 characters.";
      if (!isRequired(form.destination)) e.destination = "Destination is required.";
    }
    if (currentStep === 3) {
      if (!isRequired(form.dateStart) || !isRequired(form.dateEnd)) e.timeline = "Select start and end dates.";
      if (form.dateStart && form.dateEnd && new Date(form.dateEnd) < new Date(form.dateStart)) e.timeline = "End date must be after start date.";
      if (!isRequired(form.funded)) e.funded = "Funding type is required.";
      if (!isRequired(form.budget)) e.budget = "Budget is required.";
      else if (Number(form.budget) <= 0) e.budget = "Budget must be greater than 0.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const validateAllRequired = (): { ok: boolean; firstInvalidStep: number } => {
    const e: Partial<Record<keyof FormData, string>> = {};
    let firstInvalidStep = -1;
    const mark = (stepIdx: number) => { if (firstInvalidStep === -1) firstInvalidStep = stepIdx; };

    if (!isRequired(form.firstName) || !isValidName(form.firstName)) { e.firstName = "Valid first name is required."; mark(0); }
    if (!isRequired(form.lastName) || !isValidName(form.lastName)) { e.lastName = "Valid last name is required."; mark(0); }
    if (!isRequired(form.email) || !isValidEmail(form.email)) { e.email = "Valid email is required."; mark(0); }
    if (!isRequired(form.phone) || !isValidPhone(form.phone)) { e.phone = "Valid phone number is required."; mark(0); }
    if (!isRequired(form.country)) { e.country = "Country is required."; mark(0); }
    if (form.type === "DSO") {
      if (!isRequired(form.dsoName)) { e.dsoName = "Organization name is required."; mark(0); }
      if (!isRequired(form.associateCount)) { e.associateCount = "Associate count is required."; mark(0); }
    }
    if (!isRequired(form.experience)) { e.experience = "Experience is required."; mark(1); }
    if (!isRequired(form.procedureInterest)) { e.procedureInterest = "Procedure is required."; mark(2); }
    if (!isRequired(form.caseDescription) || form.caseDescription.trim().length < 10) { e.caseDescription = "Case description (10+ chars) is required."; mark(2); }
    if (!isRequired(form.destination)) { e.destination = "Destination is required."; mark(2); }
    if (!isRequired(form.dateStart) || !isRequired(form.dateEnd)) { e.timeline = "Start and end dates are required."; mark(3); }
    if (form.dateStart && form.dateEnd && new Date(form.dateEnd) < new Date(form.dateStart)) { e.timeline = "End date must be after start date."; mark(3); }
    if (!isRequired(form.funded)) { e.funded = "Funding type is required."; mark(3); }
    if (!isRequired(form.budget) || Number(form.budget) <= 0) { e.budget = "Budget must be greater than 0."; mark(3); }

    setErrors(e);
    return { ok: Object.keys(e).length === 0, firstInvalidStep: firstInvalidStep === -1 ? 0 : firstInvalidStep };
  };

  // const handleSubmit = () => {
  //   setSubmitted(true);
  // };
  const handleSubmit = async () => {
    const all = validateAllRequired();
    if (!all.ok) {
      setStep(all.firstInvalidStep);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
  
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${API}/applications`, {
        method:  "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body:    JSON.stringify(form),
      });
  
      const data = await res.json();
  
      if (!res.ok) {
        setSubmitError(data.error ?? "Something went wrong. Please try again.");
        return;
      }
  
      setSubmitted(true);
  
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6 py-20" style={{ background: "#F5F7FA" }}>
        <div className="max-w-lg text-center">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style={{ background: "#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color: "#16A34A" }} />
          </div>
          <h2 className="mb-3" style={{ color: "#0C1B33", fontSize: "1.75rem", fontWeight: 700 }}>Application Submitted!</h2>
          <p className="mb-2 text-base" style={{ color: "#6B7280" }}>
            Thank you, <strong>{form.firstName}</strong>. Your application has been received and is under review.
          </p>
          <p className="mb-6 text-sm" style={{ color: "#9CA3AF" }}>
            Our clinical team reviews all applications within <strong>48 hours</strong>. You'll receive an email at <span style={{ color: "#0C1B33" }}>{form.email}</span> with next steps.
          </p>
          <div className="p-5 rounded-xl border text-left mb-6" style={{ background: "white", borderColor: "#E8EAED" }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Application Summary</p>
            {[
              { label: "Name", val: `${form.firstName} ${form.lastName}` },
              { label: "Type", val: form.type },
              { label: "Procedure Interest", val: form.procedureInterest },
              { label: "Destination", val: form.destination },
              { label: "Timeline", val: form.timeline },
              { label: "Funding", val: form.funded },
            ].map((r) => (
              <div key={r.label} className="flex justify-between text-sm py-1.5 border-b" style={{ borderColor: "#F3F4F6" }}>
                <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val || "—"}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => navigate("/")}
            className="px-6 py-2.5 rounded-lg text-sm font-semibold"
            style={{ background: "#0C1B33", color: "white" }}
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0C1B33" };
  const selectStyle = { borderColor: "#E8EAED", background: "white", color: "#0C1B33" };

  const labelStyle = "block text-sm font-semibold mb-1.5";
  const labelColor = { color: "#374151" };

  return (
    <div style={{ background: "#F5F7FA" }}>
      {/* Header */}
      <section className="py-16 px-6" style={{ background: "#F5F7FA" }}>
        <div className="max-w-2xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#1A3A5C" }}>Apply Now</p>
          <h1 className="text-white mb-2" style={{ fontSize: "2rem", fontWeight: 700, color:"black" }}>Program Application</h1>
          <p className="text-sm" style={{ color: "black" }}>
            Applications are reviewed within 48 hours. Structured intake helps us match you to the right program.
          </p>
        </div>
      </section>

      {/* Progress */}
      <div className="bg-white border-b px-6 py-4" style={{ borderColor: "#E8EAED" }}>
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-2">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-2 flex-1">
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0"
                    style={{
                      background: i < step ? "#16A34A" : i === step ? "#0C1B33" : "#E8EAED",
                      color: i <= step ? "white" : "#9CA3AF",
                    }}
                  >
                    {i < step ? "✓" : i + 1}
                  </div>
                  <span className="text-xs hidden sm:block" style={{ color: i === step ? "#0C1B33" : "#9CA3AF", fontWeight: i === step ? 600 : 400 }}>{s}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="flex-1 h-0.5 mx-1" style={{ background: i < step ? "#16A34A" : "#E8EAED" }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="py-12 px-6">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl border p-8" style={{ borderColor: "#E8EAED" }}>
            <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>
              {STEPS[step]}
            </h2>
            <p className="text-sm mb-6" style={{ color: "#9CA3AF" }}>Step {step + 1} of {STEPS.length}</p>

            {/* Step 0: Personal Info */}
            {step === 0 && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className={labelClass()} style={labelColor}>First Name *</label>
                    <input className={inputClass} style={inputStyle} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} placeholder="Dr. First" />
                    {errors.firstName && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.firstName}</p>}
                  </div>
                  <div className="flex-1">
                    <label className={labelClass()} style={labelColor}>Last Name *</label>
                    <input className={inputClass} style={inputStyle} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} placeholder="Last Name" />
                    {errors.lastName && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.lastName}</p>}
                  </div>
                </div>
                <div>
                  <label className={labelClass()} style={labelColor}>Email Address *</label>
                  <input type="email" className={inputClass} style={inputStyle} value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@clinic.com" />
                  {errors.email && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.email}</p>}
                </div>
                <div>
                  <label className={labelClass()} style={labelColor}>Phone Number *</label>
                  <input className={inputClass} style={inputStyle} value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+1 555 000 0000" />
                  {errors.phone && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.phone}</p>}
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className={labelClass()} style={labelColor}>Country *</label>
                    <input className={inputClass} style={inputStyle} value={form.country} onChange={(e) => set("country", e.target.value)} placeholder="USA" />
                    {errors.country && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.country}</p>}
                  </div>
                  <div className="flex-1">
                    <label className={labelClass()} style={labelColor}>State / Province</label>
                    <input className={inputClass} style={inputStyle} value={form.state} onChange={(e) => set("state", e.target.value)} placeholder="Texas" />
                  </div>
                </div>
                <div>
                  <label className={labelClass()} style={labelColor}>I am applying as *</label>
                  <div className="flex gap-3 mt-1">
                    {(["Dentist", "DSO"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => set("type", t)}
                        className="flex-1 py-2.5 rounded-lg border text-sm font-semibold transition-all"
                        style={{
                          background: form.type === t ? "#0C1B33" : "white",
                          color: form.type === t ? "white" : "#6B7280",
                          borderColor: form.type === t ? "#0C1B33" : "#E8EAED",
                        }}
                      >
                        {t === "Dentist" ? "🦷 Individual Dentist" : "🏢 DSO / Group Practice"}
                      </button>
                    ))}
                  </div>
                </div>
                {form.type === "DSO" && (
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className={labelClass()} style={labelColor}>Organization Name</label>
                      <input className={inputClass} style={inputStyle} value={form.dsoName} onChange={(e) => set("dsoName", e.target.value)} placeholder="Bright Smile Group" />
                      {errors.dsoName && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.dsoName}</p>}
                    </div>
                    <div className="w-32">
                      <label className={labelClass()} style={labelColor}>No. of Associates</label>
                      <input className={inputClass} style={inputStyle} value={form.associateCount} onChange={(e) => set("associateCount", e.target.value)} placeholder="e.g. 5" />
                      {errors.associateCount && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.associateCount}</p>}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 1: Experience */}
            {step === 1 && (
              <div className="space-y-3">
                <p className="text-sm mb-4" style={{ color: "#6B7280" }}>Select your current clinical experience level. This helps us match you to the most appropriate program.</p>
                {EXPERIENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    onClick={() => set("experience", opt)}
                    className="w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all"
                    style={{
                      borderColor: form.experience === opt ? "#C9A84C" : "#E8EAED",
                      background: form.experience === opt ? "#C9A84C10" : "white",
                      color: form.experience === opt ? "#0C1B33" : "#374151",
                      fontWeight: form.experience === opt ? 600 : 400,
                    }}
                  >
                    {form.experience === opt ? "✓ " : ""}{opt}
                  </button>
                ))}
                {errors.experience && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.experience}</p>}
              </div>
            )}

            {/* Step 2: Learning Objectives */}
{step === 2 && (
  <div className="space-y-4">
    <div>
      <label className={labelClass()} style={labelColor}>Clinical Cases *</label>
      <p className="text-xs mb-3" style={{ color: "#9CA3AF" }}>Select Speciality of Interest</p>
      <div className="space-y-2">
        {PROCEDURE_OPTIONS.map((opt) => (
          <button
            key={opt}
            onClick={() => set("procedureInterest", opt)}
            className="w-full text-left px-4 py-3 rounded-xl border text-sm transition-all"
            style={{
              borderColor: form.procedureInterest === opt ? "#C9A84C" : "#E8EAED",
              background: form.procedureInterest === opt ? "#C9A84C10" : "white",
              color: form.procedureInterest === opt ? "#0C1B33" : "#374151",
              fontWeight: form.procedureInterest === opt ? 600 : 400,
            }}
          >
            {form.procedureInterest === opt ? "✓ " : ""}{opt}
          </button>
        ))}
      </div>
      {errors.procedureInterest && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.procedureInterest}</p>}
    </div>

    {/* Case Details — two-part mandatory field */}
    <div style={{ border: "1px solid #E8EAED", borderRadius: 16, overflow: "hidden" }}>
      {/* Header */}
      <div style={{ padding: "12px 16px", background: "#F8F9FB", borderBottom: "1px solid #E8EAED" }}>
        <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Case Details *</p>
        <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>Describe the specific cases you want to practice and how many</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", background: "white" }}>
        {/* Left: Case Description */}
        <div style={{ padding: 16, borderRight: "1px solid #E8EAED" }}>
          <label className="block text-xs font-semibold mb-2" style={{ color: "#374151" }}>
            What cases do you want to practice? *
          </label>
          <textarea
            className="w-full text-sm outline-none"
            style={{
              border: "none",
              resize: "none",
              color: "#0C1B33",
              background: "transparent",
              lineHeight: 1.6,
            }}
            rows={4}
            value={form.caseDescription}
            onChange={(e) => set("caseDescription", e.target.value)}
            placeholder="e.g. Full arch implant placements, sinus lifts, bone grafting procedures..."
          />
          {errors.caseDescription && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.caseDescription}</p>}
        </div>
      </div>
    </div>

    <div>
      <label className={labelClass()} style={labelColor}>Preferred Destination</label>
      <select
        className={`${inputClass} appearance-none`}
        style={selectStyle}
        value={form.destination}
        onChange={(e) => set("destination", e.target.value)}
      >
        <option value="">Select destination...</option>
        {DESTINATION_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      {errors.destination && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.destination}</p>}
    </div>
  </div>
)}

            {/* Step 3: Timeline & Funding */}
{step === 3 && (
  <div className="space-y-4">
    <div>
      <label className={labelClass()} style={labelColor}>Preferred Timeline *</label>
      <div style={{ marginTop: 8, border: "1px solid #E8EAED", borderRadius: 16, overflow: "hidden", background: "white" }}>

        {/* Calendar Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid #F3F4F6" }}>
          <button
            onClick={() => {
              const d = new Date(calYear, calMonth - 1, 1);
              setCalMonth(d.getMonth());
              setCalYear(d.getFullYear());
            }}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#6B7280", lineHeight: 1, padding: "0 4px" }}
          >‹</button>
          <span style={{ fontWeight: 700, fontSize: 14, color: "#0C1B33" }}>
            {new Date(calYear, calMonth).toLocaleString("default", { month: "long", year: "numeric" })}
          </span>
          <button
            onClick={() => {
              const d = new Date(calYear, calMonth + 1, 1);
              setCalMonth(d.getMonth());
              setCalYear(d.getFullYear());
            }}
            style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: "#6B7280", lineHeight: 1, padding: "0 4px" }}
          >›</button>
        </div>

        {/* Day labels */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", padding: "8px 12px 4px", gap: 2 }}>
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
            <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 600, color: "#9CA3AF", paddingBottom: 4 }}>{d}</div>
          ))}
        </div>

        {/* Day cells */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", padding: "0 12px 12px", gap: 2 }}>
          {(() => {
            const firstDay = new Date(calYear, calMonth, 1).getDay();
            const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
            const today = new Date(); today.setHours(0,0,0,0);
            const cells = [];

            // Empty cells before first day
            for (let i = 0; i < firstDay; i++) {
              cells.push(<div key={`e-${i}`} />);
            }

            for (let day = 1; day <= daysInMonth; day++) {
              const date = new Date(calYear, calMonth, day);
              const isPast = date < today;
              const isStart = form.dateStart && date.toDateString() === new Date(form.dateStart).toDateString();
              const isEnd = form.dateEnd && date.toDateString() === new Date(form.dateEnd).toDateString();
              const isInRange = form.dateStart && form.dateEnd &&
                date > new Date(form.dateStart) && date < new Date(form.dateEnd);
              const isSelected = isStart || isEnd;

              cells.push(
                <button
                  key={day}
                  disabled={isPast}
                  onClick={() => {
                    if (!form.dateStart || (form.dateStart && form.dateEnd)) {
                      // Start fresh selection
                      set("dateStart", date.toISOString());
                      set("dateEnd", "");
                    } else {
                      // Set end date (ensure end >= start)
                      if (date >= new Date(form.dateStart)) {
                        set("dateEnd", date.toISOString());
                      } else {
                        set("dateStart", date.toISOString());
                        set("dateEnd", "");
                      }
                    }
                  }}
                  style={{
                    aspectRatio: "1",
                    borderRadius: isStart ? "50% 0 0 50%" : isEnd ? "0 50% 50% 0" : isInRange ? 0 : "50%",
                    border: "none",
                    cursor: isPast ? "not-allowed" : "pointer",
                    fontSize: 12,
                    fontWeight: isSelected ? 700 : 400,
                    background: isSelected ? "#0C1B33" : isInRange ? "#0C1B3318" : "transparent",
                    color: isSelected ? "white" : isPast ? "#D1D5DB" : isInRange ? "#0C1B33" : "#374151",
                    transition: "background 0.15s",
                  }}
                >
                  {day}
                </button>
              );
            }
            return cells;
          })()}
        </div>

        {/* Selected range display */}
        {(form.dateStart || form.dateEnd) && (
          <div style={{ padding: "10px 16px 14px", borderTop: "1px solid #F3F4F6", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 12, fontSize: 12 }}>
              <span>
                <span style={{ color: "#9CA3AF", fontWeight: 500 }}>From </span>
                <span style={{ color: "#0C1B33", fontWeight: 700 }}>
                  {form.dateStart ? new Date(form.dateStart).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                </span>
              </span>
              <span style={{ color: "#D1D5DB" }}>→</span>
              <span>
                <span style={{ color: "#9CA3AF", fontWeight: 500 }}>To </span>
                <span style={{ color: "#0C1B33", fontWeight: 700 }}>
                  {form.dateEnd ? new Date(form.dateEnd).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" }) : "..."}
                </span>
              </span>
            </div>
            <button
              onClick={() => { set("dateStart", ""); set("dateEnd", ""); }}
              style={{ fontSize: 11, color: "#9CA3AF", background: "none", border: "none", cursor: "pointer" }}
            >Clear</button>
          </div>
        )}
      </div>
      {errors.timeline && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.timeline}</p>}
    </div>

    {/* Funding Type */}
    <div>
      <label className={labelClass()} style={labelColor}>Funding Type *</label>
      <div className="flex gap-3 mt-1">
        {["Self-funded", "Employer-funded"].map((f) => (
          <button
            key={f}
            onClick={() => set("funded", f)}
            className="flex-1 py-2.5 rounded-lg border text-sm font-semibold transition-all"
            style={{
              background: form.funded === f ? "#0C1B33" : "white",
              color: form.funded === f ? "white" : "#6B7280",
              borderColor: form.funded === f ? "#0C1B33" : "#E8EAED",
            }}
          >
            {f}
          </button>
        ))}
      </div>
      {errors.funded && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.funded}</p>}
    </div>
    {/* Budget & Currency */}
<div>
  <label className={labelClass()} style={labelColor}>Budget *</label>
  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, marginTop: 4 }}>

    {/* Amount input */}
    <input
      type="number"
      min={0}
      className={inputClass}
      style={inputStyle}
      value={form.budget}
      onChange={e => set("budget", e.target.value)}
      placeholder="e.g. 5000"
    />

    {/* Currency selector */}
    <select
      className={inputClass}
      style={{ ...inputStyle, width: 110, cursor: "pointer" }}
      value={form.currency}
      onChange={e => set("currency", e.target.value)}
    >
      {[
        { code: "USD", symbol: "USD" },
        { code: "EUR", symbol: "EUR" },
        { code: "GBP", symbol: "GBP" },
        { code: "CAD", symbol: "CAD" },
        { code: "AUD", symbol: "AUD" },
        { code: "AED", symbol: "AED" },
        { code: "SAR", symbol: "SAR" },
        { code: "EGP", symbol: "EGP" },
        { code: "MAD", symbol: "MAD" },
        { code: "TRY", symbol: "₺ TRY" },
        { code: "MYR", symbol: "RM MYR" },
      ].map(c => (
        <option key={c.code} value={c.code}>{c.symbol}</option>
      ))}
    </select>
  </div>
  {errors.budget && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{errors.budget}</p>}
</div>
    {/* Additional Notes */}
    <div>
      <label className={labelClass()} style={labelColor}>Additional Notes</label>
      <textarea
        className={inputClass}
        style={{ ...inputStyle, resize: "none" }}
        rows={3}
        value={form.additionalNotes}
        onChange={(e) => set("additionalNotes", e.target.value)}
        placeholder="Any specific questions, scheduling constraints, or goals..."
      />
    </div>
  </div>
)}

            {/* Step 4: Review */}
            {step === 4 && (
              <div>
                <p className="text-sm mb-5" style={{ color: "#6B7280" }}>
                  Please review your application. Our team will review it within 48 hours and reach out at <strong>{form.email}</strong>.
                </p>
                <div className="space-y-2">
                  {[
                    { label: "Full Name", val: `${form.firstName} ${form.lastName}` },
                    { label: "Type", val: form.type + (form.dsoName ? ` — ${form.dsoName}` : "") },
                    { label: "Email", val: form.email },
                    { label: "Country", val: `${form.country}${form.state ? `, ${form.state}` : ""}` },
                    { label: "Experience Level", val: form.experience },
                    { label: "Learning Objectives", val: form.procedureInterest },
                    { label: "Case Description", val: form.caseDescription },
                    { label: "Number of Cases",  val: form.caseCount ? `${form.caseCount} cases` : "—" },
                    { label: "Destination", val: form.destination },
                    { label: "Timeline", val: form.dateStart ? `${new Date(form.dateStart).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}${
                                              form.dateEnd   ? ` → ${new Date(form.dateEnd).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}`
                                               : " (start only)" }` : "—", },
                    { label: "Funded by", val: form.funded },
                    {
                      label: "Budget",
                      val: form.budget ? `${form.currency} ${Number(form.budget).toLocaleString()}` : "—"
                    },
                  ].map((r) => (
                    <div key={r.label} className="flex justify-between py-2 border-b text-sm" style={{ borderColor: "#F3F4F6" }}>
                      <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                      <span style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val || "—"}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 p-4 rounded-xl text-xs" style={{ background: "#F8F9FB", color: "#6B7280" }}>
                  By submitting, you confirm the information above is accurate. River Dental will contact you within 48 hours. Your data is handled securely and will not be shared.
                </div>
              </div>
            )}

            {/* Error message */}
{submitError && (
  <div className="mb-4 p-3 rounded-lg text-sm" style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
    {submitError}
  </div>
)}

{/* Navigation */}
<div className="flex justify-between mt-8 pt-6 border-t" style={{ borderColor: "#F3F4F6" }}>

  {/* LEFT — Back button (steps 1–4) or empty spacer (step 0) */}
  {step > 0 ? (
    <button
      onClick={() => setStep((s) => s - 1)}
      className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
      style={{ color: "#6B7280", borderColor: "#E8EAED" }}
    >
      <ArrowLeft size={14} /> Back
    </button>
  ) : (
    <div />
  )}

  {/* RIGHT — Continue (steps 0–3) or Submit (step 4 only) */}
  {step < STEPS.length - 1 ? (
    <button
      onClick={() => {
        if (!validateStep(step)) return;
        setStep((s) => s + 1);
      }}
      className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
      style={{ background: "#1A3A5C", color: "white" }}
    >
      Continue <ArrowRight size={14} />
    </button>
  ) : (
    <button
      onClick={handleSubmit}
      disabled={submitting}
      className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
      style={{ background: submitting ? "#9CA3AF" : "#16A34A", color: "white" }}
    >
      {submitting ? "Submitting..." : "Submit Application"}
      {!submitting && <CheckCircle2 size={14} />}
    </button>
  )}

</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function labelClass() {
  return "block text-sm font-semibold mb-1.5";
}
