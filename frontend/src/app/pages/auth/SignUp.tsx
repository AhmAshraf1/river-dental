import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { Eye, EyeOff, Shield, UserCheck, Building2 } from "lucide-react";
import {
  isRequired, isStrongPassword, isValidEmail, isValidName,
  isValidPhone,
} from "../../../lib/validation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

interface SignUpForm {
  firstName: string; lastName: string; username: string;
  email: string; phone: string; country: string;
  role: "dentist" | "dso" | ""; password: string; confirmPassword: string;
}
type SignUpErrors = Partial<Record<keyof SignUpForm, string>>;

const INITIAL: SignUpForm = {
  firstName:"", lastName:"", username:"", email:"",
  phone:"", country:"", role:"", password:"", confirmPassword:"",
};

const COUNTRIES = [
  "United States","United Kingdom","Canada","Australia","Egypt",
  "United Arab Emirates","Saudi Arabia","Turkey","Germany","France",
  "Brazil","Malaysia","South Africa","India","Other",
];

// ── Password strength helper ───────────────────────────────────────────────
interface StrengthResult { score: number; label: string; color: string; }
function getPasswordStrength(pw: string): StrengthResult {
  if (!pw) return { score: 0, label: "", color: "#E8EAED" };
  let score = 0;
  if (pw.length >= 8)           score++;
  if (/[a-z]/.test(pw))         score++;
  if (/[A-Z]/.test(pw))         score++;
  if (/[0-9]/.test(pw))         score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const map: StrengthResult[] = [
    { score:0, label:"",          color:"#E8EAED" },
    { score:1, label:"Very weak", color:"#DC2626" },
    { score:2, label:"Weak",      color:"#F97316" },
    { score:3, label:"Fair",      color:"#EAB308" },
    { score:4, label:"Good",      color:"#22C55E" },
    { score:5, label:"Strong",    color:"#16A34A" },
  ];
  return map[score] ?? map[0];
}

function PasswordStrengthBar({ password }: { password: string }) {
  const { score, label, color } = getPasswordStrength(password);
  if (!password) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[1,2,3,4,5].map(i => (
          <div key={i} style={{
            flex:1, height:3, borderRadius:99,
            background: i <= score ? color : "#E8EAED",
            transition:"background 0.25s",
          }}/>
        ))}
      </div>
      <p style={{ fontSize:11, color, fontWeight:500 }}>{label}</p>
    </div>
  );
}

// ── single-field validator ──────────────────────────────────────────────────
function validateOne(field: keyof SignUpForm, value: string, form: SignUpForm): string {
  const v = value.trim();
  switch (field) {
    case "firstName":
      if (!v)                    return "First name is required.";
      if (!isValidName(v))       return "Letters only — no numbers or special characters.";
      break;
    case "lastName":
      if (!v)                    return "Last name is required.";
      if (!isValidName(v))       return "Letters only — no numbers or special characters.";
      break;
    case "username":
      if (!v)                    return "Username is required.";
      if (v.length < 3)          return "Username must be at least 3 characters.";
      if (!/^[a-zA-Z0-9_]+$/.test(v)) return "Letters, numbers and underscores only.";
      break;
    case "email":
      if (!v)                    return "Email address is required.";
      if (!isValidEmail(v))      return "Enter a valid email (e.g. name@gmail.com).";
      break;
    case "phone":
      if (!v)                    return "Phone number is required.";
      if (!isValidPhone(v))      return "Enter a valid phone number (8–15 digits).";
      break;
    case "country":
      if (!v)                    return "Please select your country.";
      break;
    case "role":
      if (!v)                    return "Please select your account type.";
      break;
    case "password":
      if (!v)                    return "Password is required.";
      if (!isStrongPassword(v))  return "Use 8+ chars with uppercase, lowercase, number and symbol.";
      break;
    case "confirmPassword":
      if (!v)                    return "Please confirm your password.";
      if (v !== form.password.trim()) return "Passwords do not match.";
      break;
  }
  return "";
}

export default function SignUp() {
  const navigate = useNavigate();

  const [form,        setForm]        = useState<SignUpForm>(INITIAL);
  const [errors,      setErrors]      = useState<SignUpErrors>({});
  const [touched,     setTouched]     = useState<Partial<Record<keyof SignUpForm,boolean>>>({});
  const [showPw,      setShowPw]      = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const set = (field: keyof SignUpForm, val: string) => {
    const updated = { ...form, [field]: val };
    setForm(updated);
    if (touched[field]) setErrors(p => ({ ...p, [field]: validateOne(field, val, updated) }));
    if (field === "password" && touched.confirmPassword)
      setErrors(p => ({ ...p, confirmPassword: validateOne("confirmPassword", updated.confirmPassword, updated) }));
  };

  const touch = (field: keyof SignUpForm) => {
    setTouched(p => ({ ...p, [field]: true }));
    setErrors(p => ({ ...p, [field]: validateOne(field, form[field] as string, form) }));
  };

  const validate = (): boolean => {
    const fields: (keyof SignUpForm)[] = [
      "firstName","lastName","username","email","phone","country","role","password","confirmPassword",
    ];
    const newErrors: SignUpErrors = {};
    const newTouched: Partial<Record<keyof SignUpForm,boolean>> = {};
    let ok = true;
    fields.forEach(f => {
      newTouched[f] = true;
      const msg = validateOne(f, form[f] as string, form);
      if (msg) { newErrors[f] = msg; ok = false; }
    });
    setTouched(t => ({ ...t,...newTouched }));
    setErrors(newErrors);
    return ok;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setServerError(null);
    try {
      const res = await fetch(`${API}/auth/signup`, {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          firstName:form.firstName, lastName:form.lastName,
          username:form.username,   email:form.email,
          phone:form.phone,         country:form.country,
          role:form.role,           password:form.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) { setServerError(data.error ?? "Something went wrong. Please try again."); return; }
      navigate("/login?registered=true");
    } catch {
      setServerError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputBase = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputSty  = (f: keyof SignUpForm) => ({
    borderColor: touched[f] && errors[f] ? "#EF4444" : "#E8EAED",
    background:"white", color:"#0C1B33",
  });
  const labelCls = "block text-xs font-semibold mb-1.5 uppercase tracking-wide";
  const labelSty = { color:"#6B7280" };
  const Err = ({ field }: { field: keyof SignUpForm }) =>
    touched[field] && errors[field]
      ? <p style={{ color:"#EF4444",fontSize:11,marginTop:4 }}>{errors[field]}</p>
      : null;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10" style={{ background:"#F8F9FB" }}>
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <span style={{ fontSize:"1.8rem",fontWeight:900,color:"#1A3A6B",letterSpacing:"-0.04em" }}>RIVER</span>
          </Link>
          <p className="text-xs mt-1 font-semibold uppercase tracking-widest" style={{ color:"#9CA3AF" }}>Dental Education</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
          <div style={{ height:4,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>
          <div className="px-8 py-8">
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:4,letterSpacing:"-0.03em" }}>Create your account</h1>
            <p style={{ color:"#9CA3AF",fontSize:13,marginBottom:28 }}>Join RIVER Dental and start your clinical education journey.</p>

            <form onSubmit={handleSubmit} noValidate>
              {/* Role */}
              <div className="mb-5">
                <label className={labelCls} style={labelSty}>Account Type *</label>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { val:"dentist",label:"I'm a Dentist", Icon:UserCheck, desc:"Individual practitioner" },
                    { val:"dso",    label:"I'm a DSO",     Icon:Building2, desc:"Organisation / group"   },
                  ] as const).map(({ val,label,Icon,desc }) => (
                    <button key={val} type="button" onClick={() => { set("role",val); touch("role"); }}
                      className="flex flex-col items-center gap-1.5 p-4 rounded-xl border text-center transition-all"
                      style={{ borderColor:form.role===val?"#1A3A6B":(touched.role&&errors.role?"#EF4444":"#E8EAED"), background:form.role===val?"#EEF2FF":"white", color:form.role===val?"#1A3A6B":"#6B7280" }}>
                      <Icon size={22} strokeWidth={form.role===val?2.5:1.8}/>
                      <span style={{ fontSize:13,fontWeight:form.role===val?700:500 }}>{label}</span>
                      <span style={{ fontSize:11,color:"#9CA3AF" }}>{desc}</span>
                    </button>
                  ))}
                </div>
                <Err field="role"/>
              </div>

              {/* Name */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className={labelCls} style={labelSty}>First Name *</label>
                  <input className={inputBase} style={inputSty("firstName")}
                    value={form.firstName} onChange={e=>set("firstName",e.target.value)} onBlur={()=>touch("firstName")} placeholder="John"/>
                  <Err field="firstName"/>
                </div>
                <div>
                  <label className={labelCls} style={labelSty}>Last Name *</label>
                  <input className={inputBase} style={inputSty("lastName")}
                    value={form.lastName} onChange={e=>set("lastName",e.target.value)} onBlur={()=>touch("lastName")} placeholder="Smith"/>
                  <Err field="lastName"/>
                </div>
              </div>

              {/* Username */}
              <div className="mb-4">
                <label className={labelCls} style={labelSty}>Username *</label>
                <input className={inputBase} style={inputSty("username")}
                  value={form.username} onChange={e=>set("username",e.target.value)} onBlur={()=>touch("username")} placeholder="dr_johnsmith"/>
                {touched.username && errors.username
                  ? <p style={{ fontSize:11,color:"#EF4444",marginTop:4 }}>{errors.username}</p>
                  : <p style={{ fontSize:11,color:"#9CA3AF",marginTop:4 }}>Letters, numbers and underscores only.</p>}
              </div>

              {/* Email */}
              <div className="mb-4">
                <label className={labelCls} style={labelSty}>Email Address *</label>
                <input type="email" className={inputBase} style={inputSty("email")}
                  value={form.email} onChange={e=>set("email",e.target.value)} onBlur={()=>touch("email")} placeholder="you@example.com"/>
                <Err field="email"/>
              </div>

              {/* Phone + Country */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className={labelCls} style={labelSty}>Phone *</label>
                  <input className={inputBase} style={inputSty("phone")}
                    value={form.phone} onChange={e=>set("phone",e.target.value)} onBlur={()=>touch("phone")} placeholder="+1 555 000 0000"/>
                  <Err field="phone"/>
                </div>
                <div>
                  <label className={labelCls} style={labelSty}>Country *</label>
                  <select className={`${inputBase} appearance-none`} style={inputSty("country")}
                    value={form.country} onChange={e=>set("country",e.target.value)} onBlur={()=>touch("country")}>
                    <option value="">Select country...</option>
                    {COUNTRIES.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                  <Err field="country"/>
                </div>
              </div>

              {/* Password */}
              <div className="mb-4">
                <label className={labelCls} style={labelSty}>Password *</label>
                <div className="relative">
                  <input type={showPw?"text":"password"} className={inputBase}
                    style={{ ...inputSty("password"),paddingRight:44 }}
                    value={form.password} onChange={e=>set("password",e.target.value)} onBlur={()=>touch("password")} placeholder="Min. 8 characters"/>
                  <button type="button" onClick={()=>setShowPw(p=>!p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ background:"none",border:"none",cursor:"pointer",color:"#9CA3AF" }}>
                    {showPw?<EyeOff size={15}/>:<Eye size={15}/>}
                  </button>
                </div>
                {/* Strength bar — shown while typing, before touched error */}
                {form.password && !(touched.password && errors.password) && (
                  <PasswordStrengthBar password={form.password}/>
                )}
                <Err field="password"/>
              </div>

              {/* Confirm Password */}
              <div className="mb-6">
                <label className={labelCls} style={labelSty}>Confirm Password *</label>
                <div className="relative">
                  <input type={showConfirm?"text":"password"} className={inputBase}
                    style={{ ...inputSty("confirmPassword"),paddingRight:44 }}
                    value={form.confirmPassword} onChange={e=>set("confirmPassword",e.target.value)} onBlur={()=>touch("confirmPassword")} placeholder="Re-enter your password"/>
                  <button type="button" onClick={()=>setShowConfirm(p=>!p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ background:"none",border:"none",cursor:"pointer",color:"#9CA3AF" }}>
                    {showConfirm?<EyeOff size={15}/>:<Eye size={15}/>}
                  </button>
                </div>
                {/* Live match indicator */}
                {form.confirmPassword && !errors.confirmPassword && form.password === form.confirmPassword && (
                  <p style={{ fontSize:11,color:"#16A34A",marginTop:4 }}>✓ Passwords match</p>
                )}
                <Err field="confirmPassword"/>
              </div>

              {serverError && (
                <div className="px-4 py-3 rounded-xl text-sm mb-5"
                  style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>
                  {serverError}
                </div>
              )}

              <button type="submit" disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
                style={{ background:loading?"#9CA3AF":"#1A3A6B",color:"white" }}>
                {loading?"Creating account...":"Create Account"}
              </button>
            </form>

            <div className="flex items-center gap-2 text-xs mt-5 justify-center" style={{ color:"#9CA3AF" }}>
              <Shield size={11}/> Your data is encrypted and secure.
            </div>
            <p className="text-center text-sm mt-5" style={{ color:"#6B7280" }}>
              Already have an account?{" "}
              <Link to="/login" style={{ color:"#1A3A6B",fontWeight:700 }}>Sign In</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color:"#9CA3AF" }}>
          © {new Date().getFullYear()} RIVER Dental Education. All rights reserved.
        </p>
      </div>
    </div>
  );
}