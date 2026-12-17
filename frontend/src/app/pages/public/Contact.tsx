import { useEffect, useRef, useState } from "react";
import { X, CheckCircle2, Send } from "lucide-react";
import { isValidEmail, isValidName, isValidPhone, normalizePhone } from "../../../lib/validation";
import { formatApiError } from "../../../hooks/useApi";
import { API } from "../../../lib/api";
import TurnstileField, { isTurnstileEnabled, type TurnstileFieldHandle } from "../../components/ui/TurnstileField";


interface ContactForm {
  fullName: string; email: string; phone: string;
  subject: string; message: string;
}
const INITIAL: ContactForm = { fullName:"", email:"", phone:"", subject:"", message:"" };

const SUBJECTS = [
  "General Enquiry","Program Information","DSO / Group Training",
  "Partnership Opportunity","Technical Support","Other",
];

interface Props { onClose: () => void; }

// ── single-field validator ─────────────────────────────────────────────────
function validateOne(field: keyof ContactForm, value: string): string {
  const v = value.trim();
  switch (field) {
    case "fullName":
      if (!v)              return "Full name is required.";
      if (!isValidName(v)) return "Letters only — no numbers or special characters.";
      break;
    case "email":
      if (!v)                return "Email address is required.";
      if (!isValidEmail(v))  return "Enter a valid email (e.g. name@gmail.com).";
      break;
    case "phone":
      if (!v)                return "Phone number is required.";
      if (!isValidPhone(v))  return "Enter a valid phone number (8–15 digits).";
      break;
    case "subject":
      if (!v) return "Please select a subject.";
      break;
    case "message":
      if (!v)          return "Message is required.";
      if (v.length<10) return "Message must be at least 10 characters.";
      break;
  }
  return "";
}

export default function ContactFormModal({ onClose }: Props) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const [form,       setForm]       = useState<ContactForm>(INITIAL);
  const [errors,     setErrors]     = useState<Partial<ContactForm>>({});
  const [touched,    setTouched]    = useState<Partial<Record<keyof ContactForm,boolean>>>({});
  const [submitted,  setSubmitted]  = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError,setSubmitError]= useState<string|null>(null);
  const [turnstileToken,setTurnstileToken] = useState<string|null>(null);
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const needsVerification = isTurnstileEnabled() && !turnstileToken;

  const set = (field: keyof ContactForm, val: string) => {
    setForm(p=>({ ...p,[field]:val }));
    if (touched[field]) setErrors(p=>({ ...p,[field]:validateOne(field,val) }));
  };

  const touch = (field: keyof ContactForm) => {
    setTouched(p=>({ ...p,[field]:true }));
    setErrors(p=>({ ...p,[field]:validateOne(field,form[field]) }));
  };

  const validate = (): boolean => {
    const fields: (keyof ContactForm)[] = ["fullName","email","phone","subject","message"];
    const newErrors: Partial<ContactForm> = {};
    const newTouched: Partial<Record<keyof ContactForm,boolean>> = {};
    let ok = true;
    fields.forEach(f => {
      newTouched[f] = true;
      const msg = validateOne(f, form[f]);
      if (msg) { newErrors[f] = msg; ok = false; }
    });
    setTouched(t=>({ ...t,...newTouched }));
    setErrors(newErrors);
    return ok;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res  = await fetch(`${API}/contact`, {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ ...form, fullName:form.fullName.trim(), email:form.email.trim().toLowerCase(), phone:normalizePhone(form.phone), turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        turnstileRef.current?.reset(); // Turnstile tokens are single-use: the server may already have consumed it
        setSubmitError(formatApiError(data));
        return;
      }
      setSubmitted(true);
    } catch {
      setSubmitError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── shared styles ─────────────────────────────────────────────────────────
  const inputBase = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputSty  = (f: keyof ContactForm) => ({
    borderColor: touched[f] && errors[f] ? "#EF4444" : "#E8EAED",
    background:"white", color:"#0C1B33",
  });
  const labelCls  = "block text-sm font-semibold mb-1.5";
  const labelSty  = { color:"#374151" };
  const Err = ({ field }: { field: keyof ContactForm }) =>
    touched[field] && errors[field]
      ? <p style={{ color:"#EF4444",fontSize:12,marginTop:4 }}>{errors[field]}</p>
      : null;

  // ── success screen ─────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
        style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(4px)" }}>
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div style={{ height:5,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>
          <div className="px-8 py-10 text-center">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{ background:"#EEF2FF",border:"2px solid #C7D2FE" }}>
              <CheckCircle2 size={40} style={{ color:"#1A3A6B" }}/>
            </div>
            <h2 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.45rem",marginBottom:8,letterSpacing:"-0.03em" }}>Message Received!</h2>
            <p style={{ color:"#6B7280",fontSize:14,lineHeight:1.7,marginBottom:4 }}>
              Thank you, <strong style={{ color:"#0C1B33" }}>{form.fullName}</strong>. Your message has been sent successfully.
            </p>
            <p style={{ color:"#6B7280",fontSize:14,lineHeight:1.7,marginBottom:28 }}>
              Our team will get back to you at <strong style={{ color:"#1A3A6B" }}>{form.email}</strong> within <strong style={{ color:"#0C1B33" }}>24 hours</strong>.
            </p>
            <div className="text-left rounded-xl p-4 mb-7" style={{ background:"#F8F9FB",border:"1px solid #E8EAED" }}>
              <p style={{ color:"#9CA3AF",fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:10 }}>What happens next</p>
              {["Our team reviews your message","You receive a personalised reply within 24 hrs","We connect you with the right specialist"].map((s,i)=>(
                <div key={i} className="flex items-start gap-2.5 mb-2 last:mb-0">
                  <div className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold mt-0.5" style={{ background:"#1A3A6B",color:"white" }}>{i+1}</div>
                  <p style={{ fontSize:13,color:"#374151",lineHeight:1.5 }}>{s}</p>
                </div>
              ))}
            </div>
            <button onClick={onClose} className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
              style={{ background:"#1A3A6B",color:"white" }}>Close</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background:"rgba(0,0,0,0.6)",backdropFilter:"blur(4px)" }}
      onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Contact RIVER Dental" className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div style={{ height:5,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)",flexShrink:0 }}/>

        {/* Header */}
        <div className="flex items-center justify-between px-7 py-5 border-b sticky top-0 bg-white z-10" style={{ borderColor:"#E8EAED" }}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-0.5" style={{ color:"#1A3A6B" }}>Get In Touch</p>
            <h2 style={{ color:"#0C1B33",fontWeight:700,fontSize:"1.1rem" }}>Contact RIVER Dental</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} style={{ background:"none",border:"none",cursor:"pointer",color:"#9CA3AF" }}><X size={20}/></button>
        </div>

        {/* Body */}
        <div className="px-7 py-6 space-y-4">
          {/* Full Name */}
          <div>
            <label htmlFor="contact-name" className={labelCls} style={labelSty}>Full Name <span style={{ color:"#EF4444" }}>*</span></label>
            <input id="contact-name" autoComplete="name" maxLength={120} aria-invalid={!!(touched.fullName&&errors.fullName)} className={inputBase} style={inputSty("fullName")}
              value={form.fullName} onChange={e=>set("fullName",e.target.value)} onBlur={()=>touch("fullName")} placeholder="Dr. Jane Smith"/>
            <Err field="fullName"/>
          </div>

          {/* Email + Phone */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="contact-email" className={labelCls} style={labelSty}>Email <span style={{ color:"#EF4444" }}>*</span></label>
              <input id="contact-email" type="email" autoComplete="email" maxLength={254} aria-invalid={!!(touched.email&&errors.email)} className={inputBase} style={inputSty("email")}
                value={form.email} onChange={e=>set("email",e.target.value)} onBlur={()=>touch("email")} placeholder="you@example.com"/>
              <Err field="email"/>
            </div>
            <div>
              <label htmlFor="contact-phone" className={labelCls} style={labelSty}>Phone <span style={{ color:"#EF4444" }}>*</span></label>
              <input id="contact-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} aria-invalid={!!(touched.phone&&errors.phone)} className={inputBase} style={inputSty("phone")}
                value={form.phone} onChange={e=>set("phone",e.target.value)} onBlur={()=>touch("phone")} placeholder="+1 555 000 0000"/>
              <Err field="phone"/>
            </div>
          </div>

          {/* Subject */}
          <div>
            <label htmlFor="contact-subject" className={labelCls} style={labelSty}>Subject <span style={{ color:"#EF4444" }}>*</span></label>
            <select id="contact-subject" aria-invalid={!!(touched.subject&&errors.subject)} className={`${inputBase} appearance-none`} style={inputSty("subject")}
              value={form.subject} onChange={e=>set("subject",e.target.value)} onBlur={()=>touch("subject")}>
              <option value="">Select a subject...</option>
              {SUBJECTS.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
            <Err field="subject"/>
          </div>

          {/* Message */}
          <div>
            <label htmlFor="contact-message" className={labelCls} style={labelSty}>Message <span style={{ color:"#EF4444" }}>*</span></label>
            <textarea id="contact-message" maxLength={5000} aria-invalid={!!(touched.message&&errors.message)} className={inputBase} style={{ ...inputSty("message"),resize:"none" }} rows={5}
              value={form.message} onChange={e=>set("message",e.target.value)} onBlur={()=>touch("message")}
              placeholder="Tell us how we can help you..."/>
            <div className="flex justify-between items-start mt-1">
              <Err field="message"/>
              <p style={{ fontSize:11,color:"#9CA3AF",flexShrink:0,marginLeft:8 }}>{form.message.length} / 5000</p>
            </div>
          </div>

          <TurnstileField ref={turnstileRef} onToken={setTurnstileToken}/>
          {needsVerification && <p style={{ fontSize:12,color:"#9CA3AF" }}>Please complete the verification check to send your message.</p>}

          {submitError && (
            <div role="alert" className="px-4 py-3 rounded-xl text-sm" style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>
              {submitError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-7 py-5 border-t sticky bottom-0 bg-white" style={{ borderColor:"#F3F4F6" }}>
          <p style={{ fontSize:12,color:"#9CA3AF" }}>We reply within 24 hours</p>
          <button onClick={handleSubmit} disabled={submitting||needsVerification}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all hover:opacity-90 active:scale-95"
            style={{ background:(submitting||needsVerification)?"#9CA3AF":"#1A3A6B",color:"white" }}>
            {submitting?"Sending...":"Send Message"}
            {!submitting&&<Send size={14}/>}
          </button>
        </div>
      </div>
    </div>
  );
}