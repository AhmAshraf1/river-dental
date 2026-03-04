import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router";
import { Shield, Eye, EyeOff } from "lucide-react";
import { useAuth } from "/Users/ahmedashraf/Downloads/webapp_redesign/frontend/src/context/AuthContext.tsx";

export default function Login() {
  const navigate = useNavigate();
  const { login, user } = useAuth();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);

  // FIX 1 & 2: Redirect inside useEffect, not during render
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
    setLoading(true);
    setError(null);

    const result = await login(email, password);

    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    // FIX 3: Removed illegal useAuth() call inside handler.
    // The useEffect above watches `user` and redirects once context updates.
  };

  const inputClass = "w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0A1628" };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-16"
      style={{ background: "#F8F9FC" }}>

      {/* Logo */}
      <div className="flex flex-col items-center mb-8">
        <Link to="/" className="flex items-center gap-2.5">
        <div className="w-40 h-32 rounded-2xl flex items-center justify-center">
          <img 
                src="/src/app/pages/public/River-trans.png" 
                alt="River Logo" 
                className="h-auto w-auto object-contain group-hover:scale-105 transition-transform drop-shadow-lg"
              />
        </div>
        </Link>
        <h1 className="text-2xl font-extrabold mb-1"
          style={{ color: "#0A1628", letterSpacing: "-0.04em" }}>
          RIVER Dental Portal
        </h1>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>
          Sign in to access your portal
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleLogin}
        className="w-full max-w-sm bg-white rounded-2xl border p-8"
        style={{ borderColor: "#EAECF0" }}>

        {error && (
          <div className="mb-4 p-3 rounded-lg text-sm"
            style={{ background: "#FEF2F2", color: "#DC2626", border: "1px solid #FECACA" }}>
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="block text-sm font-semibold mb-1.5"
            style={{ color: "#374151" }}>
            Email Address
          </label>
          <input
            type="email"
            className={inputClass}
            style={inputStyle}
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@clinic.com"
            required
            autoFocus
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-semibold mb-1.5"
            style={{ color: "#374151" }}>
            Password
          </label>
          <div className="relative">
            <input
              type={showPw ? "text" : "password"}
              className={inputClass}
              style={{ ...inputStyle, paddingRight: "44px" }}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: "#9CA3AF", background: "none", border: "none", cursor: "pointer" }}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
          style={{ background: loading ? "#9CA3AF" : "#1A3A6B", color: "white" }}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <div className="flex items-center gap-2 text-xs mt-6" style={{ color: "#9CA3AF" }}>
        <Shield size={12} />
        Secure login — your session is encrypted
      </div>
    </div>
  );
}