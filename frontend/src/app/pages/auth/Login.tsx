import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router";
import { Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.tsx";
import { isRequired, isValidEmail } from "../../../lib/validation";

export default function Login() {
  const navigate       = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, user } = useAuth();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);

  // per-field errors + touched
  const [fieldErrors,  setFieldErrors]  = useState<{ email?: string; password?: string }>({});
  const [fieldTouched, setFieldTouched] = useState<{ email?: boolean; password?: boolean }>({});

  const justRegistered = searchParams.get("registered") === "true";
  const justReset      = searchParams.get("reset") === "true";

  useEffect(() => {
    if (user) {
      const roleHome: Record<string, string> = {
        admin:"/admin", dentist:"/dentist", dso:"/dso", clinic:"/clinic", provider:"/provider",
      };
      navigate(roleHome[user.role] ?? "/", { replace: true });
    }
  }, [user, navigate]);

  // ── single-field validator ──────────────────────────────────────────────
  const validateField = (field: "email" | "password", value: string): string => {
    if (field === "email") {
      if (!isRequired(value)) return "Email address is required.";
      if (!isValidEmail(value)) return "Enter a valid email (e.g. name@gmail.com).";
    }
    if (field === "password") {
      if (!isRequired(value)) return "Password is required.";
    }
    return "";
  };

  const touch = (field: "email" | "password") => {
    setFieldTouched(p => ({ ...p, [field]: true }));
    const val = field === "email" ? email : password;
    const msg = validateField(field, val);
    setFieldErrors(p => ({ ...p, [field]: msg }));
  };

  const handleChange = (field: "email" | "password", value: string) => {
    if (field === "email")    setEmail(value);
    if (field === "password") setPassword(value);
    // live-clear once touched
    if (fieldTouched[field]) {
      setFieldErrors(p => ({ ...p, [field]: validateField(field, value) }));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // touch all fields on submit to reveal any untouched errors
    const emailMsg = validateField("email",    email);
    const pwMsg    = validateField("password", password);
    setFieldTouched({ email: true, password: true });
    setFieldErrors({ email: emailMsg, password: pwMsg });
    if (emailMsg || pwMsg) return;

    setLoading(true);
    setError(null);
    const result = await login(email, password);
    if (result.error) { setError(result.error); setLoading(false); }
  };

  // ── shared styles ─────────────────────────────────────────────────────
  const inputBase = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputSty  = (f: "email" | "password") => ({
    borderColor: fieldTouched[f] && fieldErrors[f] ? "#DC2626" : "#E8EAED",
    background: "white",
    color: "#0C1B33",
  });

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background:"#F8F9FB" }}>
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <span style={{ fontSize:"1.8rem",fontWeight:900,color:"#1A3A6B",letterSpacing:"-0.04em" }}>
              RIVER Dental
            </span>
          </Link>
          <p className="text-xs mt-1 font-semibold uppercase tracking-widest" style={{ color:"#9CA3AF" }}>
            Dental Education
          </p>
        </div>

        {/* Success banner */}
        {justRegistered && (
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl mb-5 text-sm"
            style={{ background:"#F0FDF4",border:"1px solid #86EFAC",color:"#15803D" }}>
            <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p style={{ fontWeight:700,marginBottom:2 }}>Account created successfully!</p>
              <p style={{ fontSize:12,opacity:0.85 }}>
                A welcome email has been sent. Please sign in below to access your portal.
              </p>
            </div>
          </div>
        )}

        {justReset && (
          <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl mb-5 text-sm"
            style={{ background:"#F0FDF4",border:"1px solid #86EFAC",color:"#15803D" }}>
            <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
            <p style={{ fontWeight:700 }}>Password updated. Please sign in with your new password.</p>
          </div>
        )}

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
          <div style={{ height:4,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>

          <div className="px-8 py-8">
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:4,letterSpacing:"-0.03em" }}>
              Welcome back
            </h1>
            <p style={{ color:"#9CA3AF",fontSize:13,marginBottom:28 }}>
              Sign in to access your RIVER portal.
            </p>

            {/* Server / auth error */}
            {error && (
              <div className="px-4 py-3 rounded-xl text-sm mb-5"
                style={{ background:"#FEF2F2",border:"1px solid #FECACA",color:"#DC2626" }}>
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} noValidate>
              {/* Email */}
              <div className="mb-4">
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide"
                  style={{ color:"#6B7280" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  className={inputBase}
                  style={inputSty("email")}
                  value={email}
                  onChange={e => handleChange("email", e.target.value)}
                  onBlur={() => touch("email")}
                  placeholder="you@example.com"
                />
                {fieldTouched.email && fieldErrors.email && (
                  <p className="text-xs mt-1" style={{ color:"#DC2626" }}>{fieldErrors.email}</p>
                )}
              </div>

              {/* Password */}
              <div className="mb-6">
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide"
                  style={{ color:"#6B7280" }}>
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    className={inputBase}
                    style={{ ...inputSty("password"), paddingRight:"44px" }}
                    value={password}
                    onChange={e => handleChange("password", e.target.value)}
                    onBlur={() => touch("password")}
                    placeholder="••••••••"
                  />
                  <button type="button" onClick={() => setShowPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color:"#9CA3AF",background:"none",border:"none",cursor:"pointer" }}>
                    {showPw ? <EyeOff size={16}/> : <Eye size={16}/>}
                  </button>
                </div>
                {fieldTouched.password && fieldErrors.password && (
                  <p className="text-xs mt-1" style={{ color:"#DC2626" }}>{fieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit" disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
                style={{ background:loading?"#9CA3AF":"#1A3A6B",color:"white" }}>
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <p className="text-center text-sm mt-4">
              <Link to="/forgot-password" style={{ color:"#1A3A6B",fontWeight:600 }}>Forgot your password?</Link>
            </p>

            <p className="text-center text-sm mt-5" style={{ color:"#6B7280" }}>
              Don't have an account?{" "}
              <Link to="/signup" style={{ color:"#1A3A6B",fontWeight:700 }}>Sign Up</Link>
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