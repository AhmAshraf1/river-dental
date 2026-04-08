import { useState } from "react";
import { useNavigate } from "react-router";
import { CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { isRequired, isValidLocation, isValidEmail, isValidName, isValidPhone } from "../../../lib/validation";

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
// ── inline error helper ────────────
const Err = ({ msg }: { msg?: string }) =>
  msg ? <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{msg}</p> : null;
 
export default function Apply() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(INITIAL);
  const [submitted, setSubmitted] = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [touched, setTouched]   = useState<Partial<Record<keyof FormData, boolean>>>({});
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear]   = useState(new Date().getFullYear());
// ── field helpers ──
  const set = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((p) => ({ ...p, [field]: "" }));
    if (touched[field]) validateField(field, value);
  };

  const touch = (field: keyof FormData) => {
    setTouched(p => ({ ...p, [field]: true }));
    validateField(field, form[field] as string);
  };
// ── single-field live validation ──
  const validateField = (field: keyof FormData, value: string) => {
    let msg = "";
    const v = (value ?? "").trim();

    switch (field) {
      case "firstName":
        if (!v)                     msg = "First name is required.";
        else if (!isValidName(v))   msg = "Letters only — no numbers or special characters.";
        break;
      case "lastName":
        if (!v)                     msg = "Last name is required.";
        else if (!isValidName(v))   msg = "Letters only — no numbers or special characters.";
        break;
      case "email":
        if (!v)                     msg = "Email address is required.";
        else if (!isValidEmail(v))  msg = "Enter a valid email (e.g. name@gmail.com).";
        break;
      case "phone":
        if (!v)                       msg = "Phone number is required.";
        else if (!isValidPhone(v))    msg = "Enter a valid phone number (8–15 digits).";
        break;
      case "country":
        if (!v)                         msg = "Country is required.";
        else if (!isValidLocation(v))   msg = "Country must contain letters only — no numbers.";
        break;
      case "state":
        if (v && !isValidLocation(v))   msg = "State/Province must contain letters only — no numbers.";
        break;
      case "dsoName":
        if (form.type === "DSO" && !v)  msg = "Organization name is required.";
        break;
      case "associateCount":
        if (form.type === "DSO" && !v)  msg = "Associate count is required.";
        break;
      case "experience":
        if (!v)   msg = "Please select your experience level.";
        break;
      case "procedureInterest":
        if (!v)   msg = "Please select a procedure.";
        break;
      case "caseDescription":
        if (!v)              msg = "Case description is required.";
        else if (v.length < 10) msg = "Describe your cases in at least 10 characters.";
        break;
      case "destination":
        if (!v)   msg = "Please select a destination.";
        break;
      case "funded":
        if (!v)   msg = "Please select a funding type.";
        break;
      case "budget":
        if (!v)              msg = "Budget is required.";
        else if (Number(v) <= 0) msg = "Budget must be greater than 0.";
        break;
    }

    setErrors(p => ({ ...p, [field]: msg }));
    return msg === "";
  };
 // ── step-level validation (blocks Next) ──
 const validateStep = (step: number): boolean => {
  const fields: (keyof FormData)[][] = [
    ["firstName","lastName","email","phone","country",
     ...(form.type === "DSO" ? ["dsoName","associateCount"] as (keyof FormData)[] : [])],
    ["experience"],
    ["procedureInterest","caseDescription","destination"],
    ["funded","budget"],
  ];
  const stepFields = fields[step] ?? [];
  // mark all as touched so errors show
  const newTouched = { ...touched };
  stepFields.forEach(f => { newTouched[f] = true; });
  setTouched(newTouched);

  const newErrors = { ...errors };
  let ok = true;
  stepFields.forEach(f => {
    const val = (form[f] as string) ?? "";
    let msg = "";
    switch (f) {
      case "firstName":  if (!val.trim()) msg="First name is required."; else if(!isValidName(val.trim())) msg="Letters only — no numbers."; break;
      case "lastName":   if (!val.trim()) msg="Last name is required.";  else if(!isValidName(val.trim())) msg="Letters only — no numbers."; break;
      case "email":      if (!val.trim()) msg="Email is required."; else if(!isValidEmail(val.trim())) msg="Enter a valid email (e.g. name@gmail.com)."; break;
      case "phone":      if (!val.trim()) msg="Phone is required."; else if(!isValidPhone(val.trim())) msg="Enter a valid phone number."; break;
      case "country":    if (!val.trim()) msg="Country is required."; else if(!isValidLocation(val.trim())) msg="Letters only — no numbers."; break;
      case "state":      if (val.trim() && !isValidLocation(val.trim())) msg="Letters only — no numbers."; break;
      case "dsoName":    if (!val.trim()) msg="Organization name is required."; break;
      case "associateCount": if (!val.trim()) msg="Associate count is required."; break;
      case "experience": if (!val.trim()) msg="Please select your experience level."; break;
      case "procedureInterest": if (!val.trim()) msg="Please select a procedure."; break;
      case "caseDescription": if (!val.trim()) msg="Case description is required."; else if(val.trim().length<10) msg="At least 10 characters required."; break;
      case "destination": if (!val.trim()) msg="Please select a destination."; break;
      case "funded": if (!val.trim()) msg="Please select a funding type."; break;
      case "budget": if (!val.trim()) msg="Budget is required."; else if(Number(val)<=0) msg="Budget must be greater than 0."; break;
    }
    if (msg) { newErrors[f] = msg; ok = false; }
    else      { newErrors[f] = ""; }
  });

  // timeline check
  if (step === 3) {
    if (!form.dateStart || !form.dateEnd) {
      newErrors.timeline = "Please select start and end dates.";
      ok = false;
    } else if (new Date(form.dateEnd) < new Date(form.dateStart)) {
      newErrors.timeline = "End date must be after start date.";
      ok = false;
    } else {
      newErrors.timeline = "";
    }
  }

  setErrors(newErrors);
  return ok;
};

const handleSubmit = async () => {
  // validate all steps
  let allOk = true;
  for (let s = 0; s < 4; s++) {
    if (!validateStep(s)) { allOk = false; }
  }
  if (!allOk) return;

  setSubmitting(true);
  setSubmitError(null);
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    const res = await fetch(`${API}/applications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) { setSubmitError(data.error ?? "Something went wrong. Please try again."); return; }
    setSubmitted(true);
  } catch {
    setSubmitError("Network error. Please check your connection and try again.");
  } finally {
    setSubmitting(false);
  }
};
// success-screen 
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
// shared Styles
  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
  const inputStyle = (field: keyof FormData) => ({
    borderColor: touched[field] && errors[field] ? "#DC2626" : "#E8EAED",
    background: "white",
    color: "#0C1B33",
  });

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
            <h2 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>{STEPS[step]}</h2>
            <p className="text-sm mb-6" style={{ color: "#9CA3AF" }}>Step {step + 1} of {STEPS.length}</p>

            {/* ── Step 0: Personal Info ── */}
            {step === 0 && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className={labelStyle} style={labelColor}>First Name *</label>
                    <input className={inputClass} style={inputStyle("firstName")}
                      value={form.firstName}
                      onChange={e => set("firstName", e.target.value)}
                      onBlur={() => touch("firstName")}
                      placeholder="Dr. First" />
                    <Err msg={touched.firstName ? errors.firstName : ""} />
                  </div>
                  <div className="flex-1">
                    <label className={labelStyle} style={labelColor}>Last Name *</label>
                    <input className={inputClass} style={inputStyle("lastName")}
                      value={form.lastName}
                      onChange={e => set("lastName", e.target.value)}
                      onBlur={() => touch("lastName")}
                      placeholder="Last Name" />
                    <Err msg={touched.lastName ? errors.lastName : ""} />
                  </div>
                </div>

                <div>
                  <label className={labelStyle} style={labelColor}>Email Address *</label>
                  <input type="email" className={inputClass} style={inputStyle("email")}
                    value={form.email}
                    onChange={e => set("email", e.target.value)}
                    onBlur={() => touch("email")}
                    placeholder="you@clinic.com" />
                  <Err msg={touched.email ? errors.email : ""} />
                </div>

                <div>
                  <label className={labelStyle} style={labelColor}>Phone Number *</label>
                  <input className={inputClass} style={inputStyle("phone")}
                    value={form.phone}
                    onChange={e => set("phone", e.target.value)}
                    onBlur={() => touch("phone")}
                    placeholder="+1 555 000 0000" />
                  <Err msg={touched.phone ? errors.phone : ""} />
                </div>

                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className={labelStyle} style={labelColor}>Country *</label>
                    <input className={inputClass} style={inputStyle("country")}
                      value={form.country}
                      onChange={e => set("country", e.target.value)}
                      onBlur={() => touch("country")}
                      placeholder="USA" />
                    <Err msg={touched.country ? errors.country : ""} />
                  </div>
                  <div className="flex-1">
                    <label className={labelStyle} style={labelColor}>State / Province</label>
                    <input className={inputClass} style={inputStyle("state")}
                      value={form.state}
                      onChange={e => set("state", e.target.value)}
                      onBlur={() => touch("state")}
                      placeholder="Texas" />
                    <Err msg={touched.state ? errors.state : ""} />
                  </div>
                </div>

                <div>
                  <label className={labelStyle} style={labelColor}>I am applying as *</label>
                  <div className="flex gap-3 mt-1">
                    {(["Dentist", "DSO"] as const).map(t => (
                      <button key={t} onClick={() => set("type", t)}
                        className="flex-1 py-2.5 rounded-lg border text-sm font-semibold transition-all"
                        style={{ background: form.type === t ? "#0C1B33" : "white", color: form.type === t ? "white" : "#6B7280", borderColor: form.type === t ? "#0C1B33" : "#E8EAED" }}>
                        {t === "Dentist" ? "🦷 Individual Dentist" : "🏢 DSO / Group Practice"}
                      </button>
                    ))}
                  </div>
                </div>

                {form.type === "DSO" && (
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className={labelStyle} style={labelColor}>Organization Name *</label>
                      <input className={inputClass} style={inputStyle("dsoName")}
                        value={form.dsoName}
                        onChange={e => set("dsoName", e.target.value)}
                        onBlur={() => touch("dsoName")}
                        placeholder="Bright Smile Group" />
                      <Err msg={touched.dsoName ? errors.dsoName : ""} />
                    </div>
                    <div className="w-32">
                      <label className={labelStyle} style={labelColor}>No. of Associates *</label>
                      <input className={inputClass} style={inputStyle("associateCount")}
                        value={form.associateCount}
                        onChange={e => set("associateCount", e.target.value)}
                        onBlur={() => touch("associateCount")}
                        placeholder="e.g. 5" />
                      <Err msg={touched.associateCount ? errors.associateCount : ""} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Step 1: Experience ── */}
            {step === 1 && (
              <div className="space-y-3">
                <p className="text-sm mb-4" style={{ color: "#6B7280" }}>Select your current clinical experience level.</p>
                {EXPERIENCE_OPTIONS.map(opt => (
                  <button key={opt} onClick={() => { set("experience", opt); touch("experience"); }}
                    className="w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all"
                    style={{ borderColor: form.experience === opt ? "#C9A84C" : "#E8EAED", background: form.experience === opt ? "#C9A84C10" : "white", color: form.experience === opt ? "#0C1B33" : "#374151", fontWeight: form.experience === opt ? 600 : 400 }}>
                    {form.experience === opt ? "✓ " : ""}{opt}
                  </button>
                ))}
                <Err msg={touched.experience ? errors.experience : ""} />
              </div>
            )}

            {/* ── Step 2: Learning Objectives ── */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className={labelStyle} style={labelColor}>Specialty of Interest *</label>
                  <div className="space-y-2 mt-1">
                    {PROCEDURE_OPTIONS.map(opt => (
                      <button key={opt} onClick={() => { set("procedureInterest", opt); touch("procedureInterest"); }}
                        className="w-full text-left px-4 py-3 rounded-xl border text-sm transition-all"
                        style={{ borderColor: form.procedureInterest === opt ? "#C9A84C" : "#E8EAED", background: form.procedureInterest === opt ? "#C9A84C10" : "white", color: form.procedureInterest === opt ? "#0C1B33" : "#374151", fontWeight: form.procedureInterest === opt ? 600 : 400 }}>
                        {form.procedureInterest === opt ? "✓ " : ""}{opt}
                      </button>
                    ))}
                  </div>
                  <Err msg={touched.procedureInterest ? errors.procedureInterest : ""} />
                </div>

                <div style={{ border: "1px solid #E8EAED", borderRadius: 16, overflow: "hidden" }}>
                  <div style={{ padding: "12px 16px", background: "#F8F9FB", borderBottom: "1px solid #E8EAED" }}>
                    <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Case Details *</p>
                    <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>Describe the specific cases you want to practice</p>
                  </div>
                  <div style={{ padding: 16, background: "white" }}>
                    <textarea className="w-full text-sm outline-none"
                      style={{ border: "none", resize: "none", color: "#0C1B33", background: "transparent", lineHeight: 1.6 }}
                      rows={4}
                      value={form.caseDescription}
                      onChange={e => set("caseDescription", e.target.value)}
                      onBlur={() => touch("caseDescription")}
                      placeholder="e.g. Full arch implant placements, sinus lifts, bone grafting procedures..." />
                    <Err msg={touched.caseDescription ? errors.caseDescription : ""} />
                  </div>
                </div>

                <div>
                  <label className={labelStyle} style={labelColor}>Preferred Destination *</label>
                  <select className={`${inputClass} appearance-none`} style={inputStyle("destination")}
                    value={form.destination}
                    onChange={e => set("destination", e.target.value)}
                    onBlur={() => touch("destination")}>
                    <option value="">Select destination...</option>
                    {DESTINATION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <Err msg={touched.destination ? errors.destination : ""} />
                </div>
              </div>
            )}

            {/* ── Step 3: Timeline & Funding ── */}
            {step === 3 && (
              <div className="space-y-4">
                {/* Calendar */}
                <div>
                  <label className={labelStyle} style={labelColor}>Preferred Timeline *</label>
                  <div style={{ marginTop: 8, border: "1px solid #E8EAED", borderRadius: 16, overflow: "hidden", background: "white" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: "1px solid #F3F4F6" }}>
                      <button onClick={() => { const d=new Date(calYear,calMonth-1,1); setCalMonth(d.getMonth()); setCalYear(d.getFullYear()); }}
                        style={{ background:"none",border:"none",cursor:"pointer",fontSize:18,color:"#6B7280",lineHeight:1,padding:"0 4px" }}>‹</button>
                      <span style={{ fontWeight:700,fontSize:14,color:"#0C1B33" }}>
                        {new Date(calYear,calMonth).toLocaleString("default",{month:"long",year:"numeric"})}
                      </span>
                      <button onClick={() => { const d=new Date(calYear,calMonth+1,1); setCalMonth(d.getMonth()); setCalYear(d.getFullYear()); }}
                        style={{ background:"none",border:"none",cursor:"pointer",fontSize:18,color:"#6B7280",lineHeight:1,padding:"0 4px" }}>›</button>
                    </div>
                    <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",padding:"8px 12px 4px",gap:2 }}>
                      {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
                        <div key={d} style={{ textAlign:"center",fontSize:11,fontWeight:600,color:"#9CA3AF",paddingBottom:4 }}>{d}</div>
                      ))}
                    </div>
                    <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",padding:"0 12px 12px",gap:2 }}>
                      {(() => {
                        const firstDay     = new Date(calYear,calMonth,1).getDay();
                        const daysInMonth  = new Date(calYear,calMonth+1,0).getDate();
                        const today        = new Date(); today.setHours(0,0,0,0);
                        const cells        = [];
                        for (let i=0;i<firstDay;i++) cells.push(<div key={`e-${i}`}/>);
                        for (let day=1;day<=daysInMonth;day++) {
                          const date    = new Date(calYear,calMonth,day);
                          const isPast  = date < today;
                          const isStart = form.dateStart && date.toDateString()===new Date(form.dateStart).toDateString();
                          const isEnd   = form.dateEnd   && date.toDateString()===new Date(form.dateEnd).toDateString();
                          const isInRange = form.dateStart && form.dateEnd && date>new Date(form.dateStart) && date<new Date(form.dateEnd);
                          const isSel   = isStart || isEnd;
                          cells.push(
                            <button key={day} disabled={isPast}
                              onClick={() => {
                                if (!form.dateStart||(form.dateStart&&form.dateEnd)) { set("dateStart",date.toISOString()); set("dateEnd",""); }
                                else { if(date>=new Date(form.dateStart)){ set("dateEnd",date.toISOString()); } else { set("dateStart",date.toISOString()); set("dateEnd",""); } }
                              }}
                              style={{ aspectRatio:"1",borderRadius:isSel?(isStart?"50% 0 0 50%":"0 50% 50% 0"):(isInRange?0:"50%"),border:"none",cursor:isPast?"not-allowed":"pointer",fontSize:12,fontWeight:isSel?700:400,background:isSel?"#0C1B33":(isInRange?"#0C1B3318":"transparent"),color:isSel?"white":(isPast?"#D1D5DB":(isInRange?"#0C1B33":"#374151")),transition:"background 0.15s" }}>
                              {day}
                            </button>
                          );
                        }
                        return cells;
                      })()}
                    </div>
                    {(form.dateStart||form.dateEnd) && (
                      <div style={{ padding:"10px 16px 14px",borderTop:"1px solid #F3F4F6",display:"flex",alignItems:"center",justifyContent:"space-between" }}>
                        <div style={{ display:"flex",gap:12,fontSize:12 }}>
                          <span><span style={{ color:"#9CA3AF",fontWeight:500 }}>From </span><span style={{ color:"#0C1B33",fontWeight:700 }}>{form.dateStart?new Date(form.dateStart).toLocaleDateString("default",{month:"short",day:"numeric",year:"numeric"}):"—"}</span></span>
                          <span style={{ color:"#D1D5DB" }}>→</span>
                          <span><span style={{ color:"#9CA3AF",fontWeight:500 }}>To </span><span style={{ color:"#0C1B33",fontWeight:700 }}>{form.dateEnd?new Date(form.dateEnd).toLocaleDateString("default",{month:"short",day:"numeric",year:"numeric"}):"..."}</span></span>
                        </div>
                        <button onClick={()=>{set("dateStart","");set("dateEnd","");}} style={{ fontSize:11,color:"#9CA3AF",background:"none",border:"none",cursor:"pointer" }}>Clear</button>
                      </div>
                    )}
                  </div>
                  <Err msg={errors.timeline} />
                </div>

                {/* Funding */}
                <div>
                  <label className={labelStyle} style={labelColor}>Funding Type *</label>
                  <div className="flex gap-3 mt-1">
                    {["Self-funded","Employer-funded"].map(f => (
                      <button key={f} onClick={()=>{ set("funded",f); touch("funded"); }}
                        className="flex-1 py-2.5 rounded-lg border text-sm font-semibold transition-all"
                        style={{ background:form.funded===f?"#0C1B33":"white",color:form.funded===f?"white":"#6B7280",borderColor:form.funded===f?"#0C1B33":"#E8EAED" }}>
                        {f}
                      </button>
                    ))}
                  </div>
                  <Err msg={touched.funded ? errors.funded : ""} />
                </div>

                {/* Budget */}
                <div>
                  <label className={labelStyle} style={labelColor}>Budget *</label>
                  <div style={{ display:"grid",gridTemplateColumns:"1fr auto",gap:8,marginTop:4 }}>
                    <input type="number" min={0} className={inputClass} style={inputStyle("budget")}
                      value={form.budget}
                      onChange={e=>set("budget",e.target.value)}
                      onBlur={()=>touch("budget")}
                      placeholder="e.g. 5000" />
                    <select className={inputClass} style={{ ...inputStyle("currency"),width:110,cursor:"pointer" }}
                      value={form.currency} onChange={e=>set("currency",e.target.value)}>
                      {["USD","EUR","GBP","CAD","AUD","AED","SAR","EGP","MAD","TRY","MYR"].map(c=>(
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <Err msg={touched.budget ? errors.budget : ""} />
                </div>

                <div>
                  <label className={labelStyle} style={labelColor}>Additional Notes</label>
                  <textarea className={inputClass} style={{ ...inputStyle("additionalNotes"),resize:"none" }} rows={3}
                    value={form.additionalNotes} onChange={e=>set("additionalNotes",e.target.value)}
                    placeholder="Any specific questions, scheduling constraints, or goals..." />
                </div>
              </div>
            )}

            {/* ── Step 4: Review ── */}
            {step === 4 && (
              <div>
                <p className="text-sm mb-5" style={{ color: "#6B7280" }}>
                  Please review your application. Our team will review it within 48 hours and reach out at <strong>{form.email}</strong>.
                </p>
                <div className="space-y-2">
                  {[
                    { label:"Full Name",           val:`${form.firstName} ${form.lastName}` },
                    { label:"Type",                val:form.type+(form.dsoName?` — ${form.dsoName}`:"") },
                    { label:"Email",               val:form.email },
                    { label:"Country",             val:`${form.country}${form.state?`, ${form.state}`:""}` },
                    { label:"Experience Level",    val:form.experience },
                    { label:"Learning Objectives", val:form.procedureInterest },
                    { label:"Case Description",    val:form.caseDescription },
                    { label:"Destination",         val:form.destination },
                    { label:"Timeline",            val:form.dateStart?`${new Date(form.dateStart).toLocaleDateString("default",{month:"short",day:"numeric",year:"numeric"})}${form.dateEnd?` → ${new Date(form.dateEnd).toLocaleDateString("default",{month:"short",day:"numeric",year:"numeric"})}` : " (start only)"}` : "—" },
                    { label:"Funded by",           val:form.funded },
                    { label:"Budget",              val:form.budget?`${form.currency} ${Number(form.budget).toLocaleString()}`:"—" },
                  ].map(r => (
                    <div key={r.label} className="flex justify-between py-2 border-b text-sm" style={{ borderColor:"#F3F4F6" }}>
                      <span style={{ color:"#9CA3AF" }}>{r.label}</span>
                      <span style={{ color:"#0C1B33",fontWeight:500 }}>{r.val||"—"}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 p-4 rounded-xl text-xs" style={{ background:"#F8F9FB",color:"#6B7280" }}>
                  By submitting, you confirm the information above is accurate. River Dental will contact you within 48 hours. Your data is handled securely and will not be shared.
                </div>
              </div>
            )}

            {/* ── Error banner ── */}
            {submitError && (
              <div className="mt-4 p-3 rounded-lg text-sm" style={{ background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA" }}>
                {submitError}
              </div>
            )}

{/* ── Navigation ── */}
<div className="flex justify-between mt-8 pt-6 border-t" style={{ borderColor:"#F3F4F6" }}>
              {step > 0 ? (
                <button onClick={()=>setStep(s=>s-1)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
                  style={{ color:"#6B7280",borderColor:"#E8EAED" }}>
                  <ArrowLeft size={14}/> Back
                </button>
              ) : <div />}

              {step < STEPS.length - 1 ? (
                <button onClick={()=>{ if(validateStep(step)) setStep(s=>s+1); }}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                  style={{ background:"#1A3A5C",color:"white" }}>
                  Continue <ArrowRight size={14}/>
                </button>
              ) : (
                <button onClick={handleSubmit} disabled={submitting}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                  style={{ background:submitting?"#9CA3AF":"#16A34A",color:"white" }}>
                  {submitting ? "Submitting..." : "Submit Application"}
                  {!submitting && <CheckCircle2 size={14}/>}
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
