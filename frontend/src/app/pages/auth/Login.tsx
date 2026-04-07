import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router";
import { Shield, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.tsx";
import { isRequired, isValidEmail } from "../../../lib/validation";

export default function Login() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, user } = useAuth();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  // Show success banner if coming from sign-up
  const justRegistered = searchParams.get("registered") === "true";

  useEffect(() => {
    if (user) {
      const roleHome: Record<string, string> = {
        admin: "/admin", dentist: "/dentist", dso: "/dso", clinic: "/clinic",
      };
      navigate(roleHome[user.role] ?? "/", { replace: true });
    }
  }, [user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};
    if (!isRequired(email)) nextErrors.email = "Email is required.";
    else if (!isValidEmail(email)) nextErrors.email = "Enter a valid email address.";
    if (!isRequired(password)) nextErrors.password = "Password is required.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    setError(null);

    const result = await login(email, password);

    if (result.error) {
      setError(result.error);
      setLoading(false);
    }
  };

  const inputClass = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0C1B33" };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "#F8F9FB" }}
    >
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-block">
            <span style={{ fontSize: "1.8rem", fontWeight: 900, color: "#1A3A6B", letterSpacing: "-0.04em" }}>
              RIVER Dental
            </span>
          </Link>
          <p className="text-xs mt-1 font-semibold uppercase tracking-widest" style={{ color: "#9CA3AF" }}>
            Dental Education
          </p>
        </div>

        {/* ── Success banner (post sign-up) ── */}
        {justRegistered && (
          <div
            className="flex items-start gap-3 px-4 py-3.5 rounded-xl mb-5 text-sm"
            style={{ background: "#F0FDF4", border: "1px solid #86EFAC", color: "#15803D" }}
          >
            <CheckCircle2 size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p style={{ fontWeight: 700, marginBottom: 2 }}>Account created successfully!</p>
              <p style={{ fontSize: 12, opacity: 0.85 }}>
                A welcome email has been sent. Please sign in below to access your portal.
              </p>
            </div>
          </div>
        )}

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor: "#E8EAED" }}>

          {/* Top accent */}
          <div style={{ height: 4, background: "linear-gradient(90deg, #1A3A6B, #4a90e2)" }} />

          <div className="px-8 py-8">
            <h1 style={{ color: "#0C1B33", fontWeight: 800, fontSize: "1.35rem", marginBottom: 4, letterSpacing: "-0.03em" }}>
              Welcome back
            </h1>
            <p style={{ color: "#9CA3AF", fontSize: 13, marginBottom: 28 }}>
              Sign in to access your RIVER portal.
            </p>

            {/* Error */}
            {error && (
              <div className="px-4 py-3 rounded-xl text-sm mb-5"
                style={{ background: "#FEF2F2", border: "1px solid #FECACA", color: "#DC2626" }}>
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} noValidate>
              {/* Email */}
              <div className="mb-4">
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide"
                  style={{ color: "#6B7280" }}>Email Address</label>
                <input
                  type="email" className={inputClass} style={inputStyle}
                  value={email} onChange={e => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors(p => ({ ...p, email: undefined })); }}
                  placeholder="you@example.com" required
                />
                {fieldErrors.email && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{fieldErrors.email}</p>}
              </div>

              {/* Password */}
              <div className="mb-6">
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wide"
                  style={{ color: "#6B7280" }}>Password</label>
                <div className="relative">
                  <input
                    type={showPw ? "text" : "password"}
                    className={inputClass}
                    style={{ ...inputStyle, paddingRight: "44px" }}
                    value={password} onChange={e => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors(p => ({ ...p, password: undefined })); }}
                    placeholder="••••••••" required
                  />
                  <button type="button" onClick={() => setShowPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: "#9CA3AF", background: "none", border: "none", cursor: "pointer" }}>
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {fieldErrors.password && <p className="text-xs mt-1" style={{ color: "#DC2626" }}>{fieldErrors.password}</p>}
              </div>

              <button
                type="submit" disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-bold transition-all hover:opacity-90 active:scale-95"
                style={{ background: loading ? "#9CA3AF" : "#1A3A6B", color: "white" }}>
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            {/* ── Sign up link ── */}
            <p className="text-center text-sm mt-5" style={{ color: "#6B7280" }}>
              Don't have an account?{" "}
              <Link to="/signup" style={{ color: "#1A3A6B", fontWeight: 700 }}>
                Sign Up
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