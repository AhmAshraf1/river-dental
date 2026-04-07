import { useState } from "react";
import { useNavigate, Link } from "react-router";
import { Eye, EyeOff, Shield, UserCheck, Building2 } from "lucide-react";
import { isRequired, isStrongPassword, isValidEmail, isValidName, isValidPhone } from "../../../lib/validation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

interface SignUpForm {
  firstName:       string;
  lastName:        string;
  username:        string;
  email:           string;
  phone:           string;
  country:         string;
  role:            "dentist" | "dso" | "";
  password:        string;
  confirmPassword: string;
}

// Separate type for errors — all fields are plain strings
type SignUpErrors = Partial<Record<keyof SignUpForm, string>>;

const INITIAL: SignUpForm = {
  firstName: "", lastName: "", username: "", email: "",
  phone: "", country: "", role: "", password: "", confirmPassword: "",
};

const COUNTRIES = [
  "United States", "United Kingdom", "Canada", "Australia", "Egypt",
  "United Arab Emirates", "Saudi Arabia", "Turkey", "Germany", "France",
  "Brazil", "Malaysia", "South Africa", "India", "Other",
];

export default function SignUp() {
  const navigate = useNavigate();

  const [form,        setForm]        = useState<SignUpForm>(INITIAL);
  const [errors,      setErrors]      = useState<SignUpErrors>({});
  const [showPw,      setShowPw]      = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const set = (field: keyof SignUpForm, val: string) => {
    setForm(p => ({ ...p, [field]: val }));
    if (errors[field]) setErrors(p => ({ ...p, [field]: "" }));
  };

  const validate = (): boolean => {
    const e: SignUpErrors = {};
    if (!isRequired(form.firstName)) e.firstName = "First name is required.";
    else if (!isValidName(form.firstName)) e.firstName = "Use letters only for first name.";
    if (!isRequired(form.lastName)) e.lastName = "Last name is required.";
    else if (!isValidName(form.lastName)) e.lastName = "Use letters only for last name.";
    if (!form.username.trim())        e.username        = "Username is required.";
    else if (form.username.length < 3) e.username       = "Username must be at least 3 characters.";
    else if (!/^[a-zA-Z0-9_]+$/.test(form.username))
                                      e.username        = "Username can only contain letters, numbers and underscores.";
    if (!isRequired(form.email))      e.email = "Email address is required.";
    else if (!isValidEmail(form.email)) e.email = "Please enter a valid email address.";
    if (!isRequired(form.phone)) e.phone = "Phone number is required.";
    else if (!isValidPhone(form.phone)) e.phone = "Please enter a valid phone number.";
    if (!form.country)                e.country         = "Please select your country.";
    if (!form.role)                   e.role            = "Please select your account type.";
    if (!form.password)               e.password        = "Password is required.";
    else if (!isStrongPassword(form.password)) e.password = "Use 8+ chars with upper, lower, number, and symbol.";
    if (!form.confirmPassword)        e.confirmPassword = "Please confirm your password.";
    else if (form.password !== form.confirmPassword)
                                      e.confirmPassword = "Passwords do not match.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setServerError(null);

    try {
      const res = await fetch(`${API}/auth/signup`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          firstName: form.firstName,
          lastName:  form.lastName,
          username:  form.username,
          email:     form.email,
          phone:     form.phone,
          country:   form.country,
          role:      form.role,
          password:  form.password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setServerError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      // Redirect to login with success flag
      navigate("/login?registered=true");

    } catch {
      setServerError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Shared input styles ──────────────────────────────────────────
  const inputBase = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = (hasError: boolean) => ({
    borderColor: hasError ? "#EF4444" : "#E8EAED",
    background: "white",
    color: "#0C1B33",
  });
  const labelClass  = "block text-xs font-semibold mb-1.5 uppercase tracking-wide";
  const labelStyle  = { color: "#6B7280" };
  const errorStyle  = { color: "#EF4444", fontSize: 11, marginTop: 4 };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-10"
      style={{ background: "#F8F9FB" }}
    >
      <div className="w-full max-w-lg">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <span style={{ fontSize: "1.8rem", fontWeight: 900, color: "#1A3A6B", letterSpacing: "-0.04em" }}>
              RIVER
            </span>
          </Link>
          <p className="text-xs mt-1 font-semibold uppercase tracking-widest" style={{ color: "#9CA3AF" }}>
            Dental Education
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor: "#E8EAED" }}>

          {/* Top accent */}
          <div style={{ height: 4, background: "linear-gradient(90deg, #1A3A6B, #4a90e2)" }} />

          <div className="px-8 py-8">
            <h1 style={{ color: "#0C1B33", fontWeight: 800, fontSize: "1.35rem", marginBottom: 4, letterSpacing: "-0.03em" }}>
              Create your account
            </h1>
            <p style={{ color: "#9CA3AF", fontSize: 13, marginBottom: 28 }}>
              Join RIVER Dental and start your clinical education journey.
            </p>

            <form onSubmit={handleSubmit} noValidate>

              {/* ── Role picker ── */}
              <div className="mb-5">
                <label className={labelClass} style={labelStyle}>Account Type *</label>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { val: "dentist", label: "I'm a Dentist",      Icon: UserCheck,  desc: "Individual practitioner" },
                    { val: "dso",     label: "I'm a DSO",          Icon: Building2,  desc: "Organisation / group" },
                  ] as const).map(({ val, label, Icon, desc }) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => set("role", val)}
                      className="flex flex-col items-center gap-1.5 p-4 rounded-xl border text-center transition-all"
                      style={{
                        borderColor: form.role === val ? "#1A3A6B" : errors.role ? "#EF4444" : "#E8EAED",
                        background:  form.role === val ? "#EEF2FF" : "white",
                        color:       form.role === val ? "#1A3A6B" : "#6B7280",
                      }}
                    >
                      <Icon size={22} strokeWidth={form.role === val ? 2.5 : 1.8} />
                      <span style={{ fontSize: 13, fontWeight: form.role === val ? 700 : 500 }}>{label}</span>
                      <span style={{ fontSize: 11, color: "#9CA3AF" }}>{desc}</span>
                    </button>
                  ))}
                </div>
                {errors.role && <p style={errorStyle}>{errors.role}</p>}
              </div>

              {/* ── Name row ── */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className={labelClass} style={labelStyle}>First Name *</label>
                  <input
                    className={inputBase} style={inputStyle(!!errors.firstName)}
                    value={form.firstName} onChange={e => set("firstName", e.target.value)}
                    placeholder="John"
                  />
                  {errors.firstName && <p style={errorStyle}>{errors.firstName}</p>}
                </div>
                <div>
                  <label className={labelClass} style={labelStyle}>Last Name *</label>
                  <input
                    className={inputBase} style={inputStyle(!!errors.lastName)}
                    value={form.lastName} onChange={e => set("lastName", e.target.value)}
                    placeholder="Smith"
                  />
                  {errors.lastName && <p style={errorStyle}>{errors.lastName}</p>}
                </div>
              </div>

              {/* ── Username ── */}
              <div className="mb-4">
                <label className={labelClass} style={labelStyle}>Username *</label>
                <input
                  className={inputBase} style={inputStyle(!!errors.username)}
                  value={form.username} onChange={e => set("username", e.target.value)}
                  placeholder="dr_johnsmith"
                />
                {errors.username
                  ? <p style={errorStyle}>{errors.username}</p>
                  : <p style={{ fontSize: 11, color: "#9CA3AF", marginTop: 4 }}>Letters, numbers and underscores only.</p>
                }
              </div>

              {/* ── Email ── */}
              <div className="mb-4">
                <label className={labelClass} style={labelStyle}>Email Address *</label>
                <input
                  type="email" className={inputBase} style={inputStyle(!!errors.email)}
                  value={form.email} onChange={e => set("email", e.target.value)}
                  placeholder="you@example.com"
                />
                {errors.email && <p style={errorStyle}>{errors.email}</p>}
              </div>

              {/* ── Phone + Country row ── */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div>
                  <label className={labelClass} style={labelStyle}>Phone *</label>
                  <input
                    className={inputBase} style={inputStyle(!!errors.phone)}
                    value={form.phone} onChange={e => set("phone", e.target.value)}
                    placeholder="+1 555 000 0000"
                  />
                  {errors.phone && <p style={errorStyle}>{errors.phone}</p>}
                </div>
                <div>
                  <label className={labelClass} style={labelStyle}>Country *</label>
                  <select
                    className={`${inputBase} appearance-none`}
                    style={inputStyle(!!errors.country)}
                    value={form.country} onChange={e => set("country", e.target.value)}
                  >
                    <option value="">Select country...</option>
                    {COUNTRIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  {errors.country && <p style={errorStyle}>{errors.country}</p>}
                </div>
              </div>

              {/* ── Password ── */}
              <div className="mb-4">
                <label className={labelClass} style={labelStyle}>Password *</label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    className={inputBase} style={{ ...inputStyle(!!errors.password), paddingRight: 44 }}
                    value={form.password} onChange={e => set("password", e.target.value)}
                    placeholder="Min. 8 characters"
                  />
                  <button type="button" onClick={() => setShowPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#9CA3AF" }}>
                    {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && <p style={errorStyle}>{errors.password}</p>}
              </div>

              {/* ── Confirm Password ── */}
              <div className="mb-6">
                <label className={labelClass} style={labelStyle}>Confirm Password *</label>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    className={inputBase} style={{ ...inputStyle(!!errors.confirmPassword), paddingRight: 44 }}
                    value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)}
                    placeholder="Re-enter your password"
                  />
                  <button type="button" onClick={() => setShowConfirm(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#9CA3AF" }}>
                    {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.confirmPassword && <p style={errorStyle}>{errors.confirmPassword}</p>}
              </div>

              {/* ── Server error ── */}
              {serverError && (
                <div className="px-4 py-3 rounded-xl text-sm mb-5"
                  style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}>
                  {serverError}
                </div>
              )}

              {/* ── Submit ── */}
              <button
                type="submit" disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
                style={{ background: loading ? "#9CA3AF" : "#1A3A6B", color: "white" }}
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>

            {/* ── Footer links ── */}
            <div className="flex items-center gap-2 text-xs mt-5 justify-center" style={{ color: "#9CA3AF" }}>
              <Shield size={11} />
              Your data is encrypted and secure.
            </div>

            <p className="text-center text-sm mt-5" style={{ color: "#6B7280" }}>
              Already have an account?{" "}
              <Link to="/login" style={{ color: "#1A3A6B", fontWeight: 700 }}>
                Sign In
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: "#9CA3AF" }}>
          © {new Date().getFullYear()} RIVER Dental Education. All rights reserved.
        </p>
      </div>
    </div>
  );
}