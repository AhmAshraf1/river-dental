import { useState } from "react";
import { ArrowRight, ArrowLeft, CheckCircle2, X } from "lucide-react";
import { isValidEmail, isValidName, isValidPhone, normalizePhone } from "../../../lib/validation";
import { formatApiError } from "../../../hooks/useApi";
import { CountryPicker, StatePicker } from "../../components/ui/CountrySelect";
import { API } from "../../../lib/api";


const DSO_STEPS = ["Organization Info", "Training Needs", "Logistics", "Review"];

interface DSOForm {
  orgName: string; contactName: string; contactRole: string;
  email: string; phone: string;
  country: string; countryCode: string;
  state: string;  stateCode: string;
  locationCount: string;
  associateCount: string; specialtyFocus: string; currentTraining: string;
  trainingGoal: string; timeline: string; budget: string;
  preferredDestination: string; additionalNotes: string;
}

const DSO_INITIAL: DSOForm = {
  orgName:"", contactName:"", contactRole:"", email:"", phone:"",
  country:"", countryCode:"", state:"", stateCode:"",
  locationCount:"", associateCount:"", specialtyFocus:"", currentTraining:"",
  trainingGoal:"", timeline:"", budget:"", preferredDestination:"", additionalNotes:"",
};

interface Props { onClose: () => void; }

function validateOne(field: keyof DSOForm, value: string, form: DSOForm): string {
  const v = value.trim();
  switch (field) {
    case "orgName":     if (!v) return "Organization name is required."; break;
    case "contactName":
      if (!v)              return "Contact name is required.";
      if (!isValidName(v)) return "Letters only — no numbers or special characters.";
      break;
    case "contactRole": if (!v) return "Contact role is required."; break;
    case "email":
      if (!v)               return "Work email is required.";
      if (!isValidEmail(v)) return "Enter a valid email (e.g. name@company.com).";
      break;
    case "phone":
      if (!v)               return "Phone number is required.";
      if (!isValidPhone(v)) return "Enter a valid phone number (8–15 digits).";
      break;
    case "country":     if (!v) return "Country is required."; break;
    case "locationCount":
      if (!v)             return "Number of locations is required.";
      if (!/^\d+$/.test(v)) return "Enter a whole number.";
      if (Number(v) <= 0) return "Locations must be greater than 0.";
      if (Number(v) > 10000) return "Maximum is 10,000.";
      break;
    case "associateCount":     if (!v) return "Associate count is required."; break;
    case "specialtyFocus":     if (!v) return "Specialty focus is required."; break;
    case "trainingGoal":
      if (!v)          return "Training goal is required.";
      if (v.length<10) return "Training goal must be at least 10 characters.";
      break;
    case "timeline":             if (!v) return "Timeline is required."; break;
    case "budget":               if (!v) return "Budget is required."; break;
    case "preferredDestination": if (!v) return "Preferred destination is required."; break;
  }
  return "";
}

export default function DSOConsultationModal({ onClose }: Props) {
  const [step,        setStep]        = useState(0);
  const [form,        setForm]        = useState<DSOForm>(DSO_INITIAL);
  const [errors,      setErrors]      = useState<Partial<Record<keyof DSOForm,string>>>({});
  const [touched,     setTouched]     = useState<Partial<Record<keyof DSOForm,boolean>>>({});
  const [submitted,   setSubmitted]   = useState(false);
  const [submitting,  setSubmitting]  = useState(false);
  const [submitError, setSubmitError] = useState<string|null>(null);

  const set = (field: keyof DSOForm, val: string) => {
    setForm(p=>({ ...p,[field]:val }));
    if (touched[field]) setErrors(p=>({ ...p,[field]:validateOne(field,val,form) }));
  };

  // Button choices: set + touch + validate with the NEW value
  const choose = (field: keyof DSOForm, val: string) => {
    setForm(p=>({ ...p,[field]:val }));
    setTouched(p=>({ ...p,[field]:true }));
    setErrors(p=>({ ...p,[field]:validateOne(field,val,{ ...form,[field]:val }) }));
  };

  const touch = (field: keyof DSOForm) => {
    setTouched(p=>({ ...p,[field]:true }));
    setErrors(p=>({ ...p,[field]:validateOne(field,form[field],form) }));
  };

  const setCountry = (displayName: string, code: string) => {
    setForm(p=>({ ...p, country:displayName, countryCode:code, state:"", stateCode:"" }));
    if (touched.country) setErrors(p=>({ ...p, country: displayName?"":"Country is required." }));
  };

  const setStateField = (name: string, code: string) => {
    setForm(p=>({ ...p, state:name, stateCode:code }));
  };

  const validateStep = (s: number): boolean => {
    const stepFields: (keyof DSOForm)[][] = [
      ["orgName","contactName","contactRole","email","phone","country","locationCount"],
      ["associateCount","specialtyFocus","trainingGoal"],
      ["timeline","budget","preferredDestination"],
      [],
    ];
    const fields = stepFields[s] ?? [];
    const newTouched = { ...touched };
    const newErrors  = { ...errors };
    let ok = true;
    fields.forEach(f => {
      newTouched[f] = true;
      const msg = validateOne(f, form[f], form);
      if (msg) { newErrors[f]=msg; ok=false; } else newErrors[f]="";
    });
    setTouched(newTouched);
    setErrors(newErrors);
    return ok;
  };

  const handleDSOSubmit = async () => {
    let allOk = true;
    for (let s=0;s<3;s++) if (!validateStep(s)) allOk=false;
    if (!allOk) return;
    setSubmitting(true); setSubmitError(null);
    try {
      const res = await fetch(`${API}/dso-consultations`, {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ ...form, email:form.email.trim().toLowerCase(), phone:normalizePhone(form.phone), locationCount:Number(form.locationCount) }),
      });
      const data = await res.json();
      if (!res.ok) { setSubmitError(formatApiError(data)); return; }
      setSubmitted(true);
    } catch { setSubmitError("Network error. Please try again."); }
    finally  { setSubmitting(false); }
  };

  // ── styles ────────────────────────────────────────────────────────────────
  const inputBase = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
  const inputSty  = (f: keyof DSOForm) => ({
    borderColor: touched[f]&&errors[f] ? "#EF4444" : "#E8EAED",
    background:"white", color:"#0C1B33",
  });
  const labelCls = "block text-sm font-semibold mb-1.5";
  const labelClr = { color:"#374151" };
  const Err = ({ field }: { field: keyof DSOForm }) =>
    touched[field]&&errors[field]
      ? <p className="text-xs mt-1" style={{ color:"#EF4444" }}>{errors[field]}</p>
      : null;

  const OptionBtn = ({ field, val, label }: { field: keyof DSOForm; val: string; label: string }) => (
    <button type="button" aria-pressed={form[field]===val} onClick={()=>choose(field,val)}
      className="w-full text-left px-4 py-3 rounded-xl border text-sm transition-all"
      style={{ borderColor:form[field]===val?"#C9A84C":(touched[field]&&errors[field]?"#EF4444":"#E8EAED"),background:form[field]===val?"#C9A84C10":"white",color:form[field]===val?"#0C1B33":"#374151",fontWeight:form[field]===val?600:400 }}>
      {form[field]===val?"✓ ":""}{label}
    </button>
  );

  // ── success ───────────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(4px)" }}>
        <div className="bg-white rounded-2xl p-10 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background:"#16A34A15" }}>
            <CheckCircle2 size={32} style={{ color:"#16A34A" }}/>
          </div>
          <h2 className="mb-2" style={{ color:"#0C1B33",fontWeight:700,fontSize:"1.4rem" }}>Request Received!</h2>
          <p className="text-sm mb-2" style={{ color:"#6B7280" }}>
            Thank you, <strong>{form.contactName}</strong>. A River Dental DSO specialist will contact you at{" "}
            <span style={{ color:"#0C1B33" }}>{form.email}</span> within <strong>24 hours</strong>.
          </p>
          <p className="text-xs mb-6" style={{ color:"#9CA3AF" }}>Organization: {form.orgName} · Associates: {form.associateCount}</p>
          <button onClick={onClose} className="px-6 py-2.5 rounded-lg text-sm font-semibold" style={{ background:"#0C1B33",color:"white" }}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(4px)" }}
      onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b sticky top-0 bg-white z-10" style={{ borderColor:"#E8EAED" }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color:"#C9A84C" }}>DSO Consultation</p>
            <h2 style={{ color:"#0C1B33",fontWeight:700,fontSize:"1.1rem" }}>Request a DSO Consultation</h2>
          </div>
          <button onClick={onClose} style={{ background:"none",border:"none",cursor:"pointer",color:"#9CA3AF" }}><X size={20}/></button>
        </div>

        {/* Progress */}
        <div className="px-7 pt-4 pb-2">
          <div className="flex gap-1.5">
            {DSO_STEPS.map((s,i)=>(
              <div key={s} style={{ flex:1 }}>
                <div style={{ height:4,borderRadius:999,background:i<=step?"#C9A84C":"#E8EAED",transition:"background 0.3s" }}/>
                <p className="text-xs mt-1.5 text-center hidden sm:block" style={{ color:i===step?"#0C1B33":"#9CA3AF",fontWeight:i===step?600:400 }}>{s}</p>
              </div>
            ))}
          </div>
          <p className="text-xs mt-2" style={{ color:"#9CA3AF" }}>Step {step+1} of {DSO_STEPS.length} — {DSO_STEPS[step]}</p>
        </div>

        {/* Body */}
        <div className="px-7 py-5 space-y-4">

          {/* Step 0 */}
          {step===0&&(<>
            <div>
              <label className={labelCls} style={labelClr}>Organization Name *</label>
              <input autoComplete="organization" maxLength={120} className={inputBase} style={inputSty("orgName")}
                value={form.orgName} onChange={e=>set("orgName",e.target.value)} onBlur={()=>touch("orgName")} placeholder="Bright Smile Group"/>
              <Err field="orgName"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} style={labelClr}>Your Name *</label>
                <input autoComplete="name" maxLength={120} className={inputBase} style={inputSty("contactName")}
                  value={form.contactName} onChange={e=>set("contactName",e.target.value)} onBlur={()=>touch("contactName")} placeholder="Full Name"/>
                <Err field="contactName"/>
              </div>
              <div>
                <label className={labelCls} style={labelClr}>Your Role *</label>
                <input autoComplete="organization-title" maxLength={200} className={inputBase} style={inputSty("contactRole")}
                  value={form.contactRole} onChange={e=>set("contactRole",e.target.value)} onBlur={()=>touch("contactRole")} placeholder="e.g. Chief Clinical Officer"/>
                <Err field="contactRole"/>
              </div>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Work Email *</label>
              <input type="email" autoComplete="email" maxLength={254} className={inputBase} style={inputSty("email")}
                value={form.email} onChange={e=>set("email",e.target.value)} onBlur={()=>touch("email")} placeholder="you@organization.com"/>
              <Err field="email"/>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} style={labelClr}>Phone *</label>
                <input type="tel" inputMode="tel" autoComplete="tel" maxLength={25} className={inputBase} style={inputSty("phone")}
                  value={form.phone} onChange={e=>set("phone",e.target.value)} onBlur={()=>touch("phone")} placeholder="+1 555 000 0000"/>
                <Err field="phone"/>
              </div>
              <div>
                <label className={labelCls} style={labelClr}>No. of Locations *</label>
                <input type="number" inputMode="numeric" step={1} min={1} max={10000} className={inputBase} style={inputSty("locationCount")}
                  value={form.locationCount} onChange={e=>set("locationCount",e.target.value)} onBlur={()=>touch("locationCount")} placeholder="e.g. 12"/>
                <Err field="locationCount"/>
              </div>
            </div>

            {/* Country + State */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} style={labelClr}>Country *</label>
                <CountryPicker
                  value={form.country}
                  onChange={(name,code)=>{ setCountry(name,code); setTouched(p=>({...p,country:true})); }}
                  onBlur={()=>touch("country")}
                  hasError={!!(touched.country&&errors.country)}
                />
                <Err field="country"/>
              </div>
              <div>
                <label className={labelCls} style={labelClr}>State / Province</label>
                <StatePicker
                  countryCode={form.countryCode}
                  value={form.state}
                  onChange={(name,code)=>setStateField(name,code)}
                  onBlur={()=>touch("state")}
                  hasError={!!(touched.state&&errors.state)}
                />
              </div>
            </div>
          </>)}

          {/* Step 1 */}
          {step===1&&(<>
            <div>
              <label className={labelCls} style={labelClr}>Number of Associates to Train *</label>
              <div className="space-y-2 mt-1">
                {["1–3 associates","4–10 associates","11–25 associates","25+ associates"].map(o=>(
                  <OptionBtn key={o} field="associateCount" val={o} label={o}/>
                ))}
              </div>
              <Err field="associateCount"/>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Primary Clinical Specialty Focus *</label>
              <div className="space-y-2 mt-1">
                {["Implantology","Full-Arch Rehabilitation","Periodontal Surgery","Endodontics","Mixed / Multiple Specialties"].map(o=>(
                  <OptionBtn key={o} field="specialtyFocus" val={o} label={o}/>
                ))}
              </div>
              <Err field="specialtyFocus"/>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Current Training Setup</label>
              <div className="space-y-2 mt-1">
                {["No formal training program","In-house mentorship only","External CE courses (non-clinical)","Mix of internal & external"].map(o=>(
                  <OptionBtn key={o} field="currentTraining" val={o} label={o}/>
                ))}
              </div>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Primary Training Goal *</label>
              <textarea maxLength={2000} className={inputBase} style={{ ...inputSty("trainingGoal"),resize:"none" }} rows={3}
                value={form.trainingGoal} onChange={e=>set("trainingGoal",e.target.value)} onBlur={()=>touch("trainingGoal")}
                placeholder="e.g. Bring all associates to independent implant placement within 6 months..."/>
              <Err field="trainingGoal"/>
            </div>
          </>)}

          {/* Step 2 */}
          {step===2&&(<>
            <div>
              <label className={labelCls} style={labelClr}>Preferred Timeline *</label>
              <div className="space-y-2 mt-1">
                {["Within 1 month","1–3 months","3–6 months","6–12 months","Flexible / Planning stage"].map(o=>(
                  <OptionBtn key={o} field="timeline" val={o} label={o}/>
                ))}
              </div>
              <Err field="timeline"/>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Estimated Budget per Associate *</label>
              <div className="space-y-2 mt-1">
                {["Under $3,000","$3,000–$6,000","$6,000–$10,000","$10,000+","To be determined"].map(o=>(
                  <OptionBtn key={o} field="budget" val={o} label={o}/>
                ))}
              </div>
              <Err field="budget"/>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Preferred Destination *</label>
              <select className={`${inputBase} appearance-none`} style={inputSty("preferredDestination")}
                value={form.preferredDestination} onChange={e=>set("preferredDestination",e.target.value)} onBlur={()=>touch("preferredDestination")}>
                <option value="">Select destination...</option>
                {["Cairo, Egypt","Dubai, UAE","Marrakech, Morocco","Istanbul, Turkey","Kuala Lumpur, Malaysia","No preference"].map(o=>(
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
              <Err field="preferredDestination"/>
            </div>
            <div>
              <label className={labelCls} style={labelClr}>Additional Notes</label>
              <textarea maxLength={2000} className={inputBase} style={{ ...inputSty("additionalNotes"),resize:"none" }} rows={3}
                value={form.additionalNotes} onChange={e=>set("additionalNotes",e.target.value)}
                placeholder="Any scheduling constraints, compliance requirements, or specific goals..."/>
            </div>
          </>)}

          {/* Step 3 — Review */}
          {step===3&&(<>
            <p className="text-sm" style={{ color:"#6B7280" }}>
              Please review your consultation request. A River Dental DSO specialist will reach out at{" "}
              <strong style={{ color:"#0C1B33" }}>{form.email}</strong> within 24 hours.
            </p>
            <div className="rounded-xl border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
              {[
                { label:"Organization",     val:form.orgName },
                { label:"Contact",          val:`${form.contactName} — ${form.contactRole}` },
                { label:"Email",            val:form.email },
                { label:"Country",          val:`${form.country}${form.state?`, ${form.state}`:""}` },
                { label:"Locations",        val:form.locationCount },
                { label:"Associates",       val:form.associateCount },
                { label:"Specialty Focus",  val:form.specialtyFocus },
                { label:"Timeline",         val:form.timeline },
                { label:"Budget/Associate", val:form.budget },
                { label:"Destination",      val:form.preferredDestination },
              ].map((r,i)=>(
                <div key={r.label} className="flex justify-between px-5 py-2.5 text-sm"
                  style={{ background:i%2===0?"white":"#F8F9FB",borderBottom:"1px solid #F3F4F6" }}>
                  <span style={{ color:"#9CA3AF" }}>{r.label}</span>
                  <span style={{ color:"#0C1B33",fontWeight:500 }}>{r.val||"—"}</span>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-xl text-xs" style={{ background:"#F8F9FB",color:"#6B7280" }}>
              By submitting, you confirm this information is accurate. River Dental will contact you within 24 hours.
            </div>
          </>)}
        </div>

        {submitError&&(
          <div className="mx-7 mb-2 px-4 py-3 rounded-xl text-sm" style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>
            {submitError}
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between px-7 py-5 border-t sticky bottom-0 bg-white" style={{ borderColor:"#F3F4F6" }}>
          {step>0
            ? <button onClick={()=>setStep(s=>s-1)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold border transition-all hover:bg-gray-50"
                style={{ color:"#6B7280",borderColor:"#E8EAED" }}>
                <ArrowLeft size={14}/> Back
              </button>
            : <div/>
          }
          {step<DSO_STEPS.length-1
            ? <button onClick={()=>{ if(validateStep(step)) setStep(s=>s+1); }}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                style={{ background:"#C9A84C",color:"#0C1B33" }}>
                Continue <ArrowRight size={14}/>
              </button>
            : <button onClick={handleDSOSubmit} disabled={submitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90"
                style={{ background:submitting?"#9CA3AF":"#16A34A",color:"white" }}>
                {submitting?"Submitting...":"Submit Request"}
                {!submitting&&<CheckCircle2 size={14}/>}
              </button>
          }
        </div>
      </div>
    </div>
  );
}