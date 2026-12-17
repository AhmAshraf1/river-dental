import { useRef, useState } from "react";
import { useNavigate, Link } from "react-router";
import { Eye, EyeOff, Shield, UserCheck, Building2 } from "lucide-react";
import { isRequired, isStrongPassword, isValidEmail, isValidName } from "../../../lib/validation";
import { isValidPhone, normalizePhone } from "../../../lib/phone";
import { formatApiError } from "../../../hooks/useApi";
import { API } from "../../../lib/api";
import CountryPhoneFields from "../../components/ui/CountryPhoneFields";
import TurnstileField, { isTurnstileEnabled, type TurnstileFieldHandle } from "../../components/ui/TurnstileField";


interface SignUpForm {
  firstName: string; lastName: string; username: string;
  email: string; phone: string; country: string; countryCode: string;
  role: "dentist" | "dso" | ""; password: string; confirmPassword: string;
}
type SignUpErrors = Partial<Record<keyof SignUpForm, string>>;

const INITIAL: SignUpForm = {
  firstName:"", lastName:"", username:"", email:"",
  phone:"", country:"", countryCode:"", role:"", password:"", confirmPassword:"",
};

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
  // Passwords are never trimmed; everything else is
  const v = (field === "password" || field === "confirmPassword") ? value : value.trim();
  switch (field) {
    case "firstName":
      if (!v)                    return "First name is required.";
      if (!isValidName(v))       return "Letters only — no numbers or special characters.";
      if (v.length > 60)         return "Too long (max 60 characters).";
      break;
    case "lastName":
      if (!v)                    return "Last name is required.";
      if (!isValidName(v))       return "Letters only — no numbers or special characters.";
      break;
    case "username":
      if (!v)                    return "Username is required.";
      if (v.length < 3)          return "Username must be at least 3 characters.";
      if (v.length > 30)         return "Username must be at most 30 characters.";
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
      if (v !== v.trim())        return "Password cannot start or end with a space.";
      if (v.length > 72)         return "Password must be at most 72 characters.";
      if (!isStrongPassword(v))  return "Use 8+ chars with uppercase, lowercase, number and symbol.";
      break;
    case "confirmPassword":
      if (!v)                    return "Please confirm your password.";
      if (v !== form.password) return "Passwords do not match.";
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
  const [serverErrorCode, setServerErrorCode] = useState<number | null>(null);

  const set = (field: keyof SignUpForm, val: string) => {
    const updated = { ...form, [field]: val };
    setForm(updated);
    if (touched[field]) setErrors(p => ({ ...p, [field]: validateOne(field, val, updated) }));
    if (field === "password" && touched.confirmPassword)
      setErrors(p => ({ ...p, confirmPassword: validateOne("confirmPassword", updated.confirmPassword, updated) }));
  };

  // For button-style choices: set value, mark touched and validate with the NEW value
  const choose = (field: keyof SignUpForm, val: string) => {
    const updated = { ...form, [field]: val };
    setForm(updated);
    setTouched(p => ({ ...p, [field]: true }));
    setErrors(p => ({ ...p, [field]: validateOne(field, val, updated) }));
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

  const [turnstileToken, setTurnstileToken] = useState<string|null>(null);
  const turnstileRef = useRef<TurnstileFieldHandle>(null);
  const needsVerification = isTurnstileEnabled() && !turnstileToken;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setServerError(null);
    setServerErrorCode(null);
    try {
      const res = await fetch(`${API}/auth/signup`, {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          firstName:form.firstName, lastName:form.lastName,
          username:form.username,   email:form.email.trim().toLowerCase(),
          phone:normalizePhone(form.phone), country:form.country,
          role:form.role,           password:form.password,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        turnstileRef.current?.reset(); // Turnstile tokens are single-use: the server may already have consumed it
        setServerErrorCode(res.status);
        setServerError(formatApiError(data));
        return;
      }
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
      ? <p id={`signup-${field}-err`} style={{ color:"#EF4444",fontSize:11,marginTop:4 }}>{errors[field]}</p>
      : null;
  const ariaFor = (f: keyof SignUpForm) => ({
    "aria-invalid": !!(touched[f] && errors[f]),
    "aria-describedby": touched[f] && errors[f] ? `signup-${f}-err` : undefined,
  });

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
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
                  {([
                    { val:"dentist",label:"I'm a Dentist", Icon:UserCheck, desc:"Individual practitioner" },
                    { val:"dso",    label:"I'm a DSO",     Icon:Building2, desc:"Organisation / group"   },
                  ] as const).map(({ val,label,Icon,desc }) => (
                    <button key={val} type="button" onClick={() => choose("role",val)} role="radio" aria-checked={form.role===val}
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
                  <label htmlFor="signup-firstName" className={labelCls} style={labelSty}>First Name *</label>
                  <input id="signup-firstName" className={inputBase} style={inputSty("firstName")} {...ariaFor("firstName")}
                    autoComplete="given-name" maxLength={60} value={form.firstName} onChange={e=>set("firstName",e.target.value)} onBlur={()=>touch("firstName")} placeholder="John"/>
                  <Err field="firstName"/>
                </div>
                <div>
                  <label htmlFor="signup-lastName" className={labelCls} style={labelSty}>Last Name *</label>
                  <input id="signup-lastName" className={inputBase} style={inputSty("lastName")} {...ariaFor("lastName")}
                    autoComplete="family-name" maxLength={60} value={form.lastName} onChange={e=>set("lastName",e.target.value)} onBlur={()=>touch("lastName")} placeholder="Smith"/>
                  <Err field="lastName"/>
                </div>
              </div>

              {/* Username */}
              <div className="mb-4">
                <label htmlFor="signup-username" className={labelCls} style={labelSty}>Username *</label>
                <input id="signup-username" className={inputBase} style={inputSty("username")} {...ariaFor("username")}
                  autoComplete="username" maxLength={30} value={form.username} onChange={e=>set("username",e.target.value)} onBlur={()=>touch("username")} placeholder="dr_johnsmith"/>
                {touched.username && errors.username
                  ? <p id="signup-username-err" style={{ fontSize:11,color:"#EF4444",marginTop:4 }}>{errors.username}</p>
                  : <p style={{ fontSize:11,color:"#9CA3AF",marginTop:4 }}>Letters, numbers and underscores only.</p>}
              </div>

              {/* Email */}
              <div className="mb-4">
                <label htmlFor="signup-email" className={labelCls} style={labelSty}>Email Address *</label>
                <input id="signup-email" type="email" className={inputBase} style={inputSty("email")} {...ariaFor("email")}
                  autoComplete="email" maxLength={254} value={form.email} onChange={e=>set("email",e.target.value)} onBlur={()=>touch("email")} placeholder="you@example.com"/>
                <Err field="email"/>
              </div>

              {/* Country + Phone (auto dial code) */}
              <div className="mb-4">
                <CountryPhoneFields
                  phoneLabel="Phone"
                  value={{ country:form.country, countryCode:form.countryCode, phone:form.phone }}
                  onChange={(patch)=>{
                    const updated = { ...form, ...patch } as SignUpForm;
                    setForm(updated);
                    if (patch.country !== undefined) {
                      setTouched(p=>({ ...p, country:true }));
                      setErrors(p=>({ ...p, country: validateOne("country", patch.country as string, updated) }));
                    }
                    if (patch.phone !== undefined && touched.phone)
                      setErrors(p=>({ ...p, phone: validateOne("phone", patch.phone as string, updated) }));
                  }}
                  onCountryBlur={()=>touch("country")}
                  onPhoneBlur={()=>touch("phone")}
                  countryError={touched.country?errors.country:""}
                  phoneError={touched.phone?errors.phone:""}
                />
              </div>

              {/* Password */}
              <div className="mb-4">
                <label htmlFor="signup-password" className={labelCls} style={labelSty}>Password *</label>
                <div className="relative">
                  <input id="signup-password" type={showPw?"text":"password"} autoComplete="new-password" maxLength={72} className={inputBase}
                    style={{ ...inputSty("password"),paddingRight:44 }} {...ariaFor("password")}
                    value={form.password} onChange={e=>set("password",e.target.value)} onBlur={()=>touch("password")} placeholder="Min. 8 characters"/>
                  <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={()=>setShowPw(p=>!p)}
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
                <label htmlFor="signup-confirmPassword" className={labelCls} style={labelSty}>Confirm Password *</label>
                <div className="relative">
                  <input id="signup-confirmPassword" type={showConfirm?"text":"password"} autoComplete="new-password" maxLength={72} className={inputBase}
                    style={{ ...inputSty("confirmPassword"),paddingRight:44 }} {...ariaFor("confirmPassword")}
                    value={form.confirmPassword} onChange={e=>set("confirmPassword",e.target.value)} onBlur={()=>touch("confirmPassword")} placeholder="Re-enter your password"/>
                  <button type="button" aria-label={showConfirm ? "Hide password" : "Show password"} onClick={()=>setShowConfirm(p=>!p)}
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

              <div className="mb-5">
                <TurnstileField ref={turnstileRef} onToken={setTurnstileToken}/>
                {needsVerification && <p className="mt-2" style={{ fontSize:12,color:"#9CA3AF" }}>Please complete the verification check to continue.</p>}
              </div>

              {serverError && (
                <div role="alert" className="px-4 py-3 rounded-xl text-sm mb-5"
                  style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>
                  {serverError}
                  {serverErrorCode === 409 && /email already exists/i.test(serverError) && (
                    <span className="block mt-1">
                      <Link to="/login" style={{ color:"#B91C1C",fontWeight:700,textDecoration:"underline" }}>Sign in</Link>
                      .
                    </span>
                  )}
                </div>
              )}

              <button type="submit" disabled={loading||needsVerification}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
                style={{ background:(loading||needsVerification)?"#9CA3AF":"#1A3A6B",color:"white" }}>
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