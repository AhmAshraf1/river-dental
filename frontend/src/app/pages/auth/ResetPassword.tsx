import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { supabase } from "../../../lib/supabase";

const POLICY = [
  { ok: (p: string) => p.length >= 8,          msg: "at least 8 characters" },
  { ok: (p: string) => /[a-z]/.test(p),        msg: "a lowercase letter" },
  { ok: (p: string) => /[A-Z]/.test(p),        msg: "an uppercase letter" },
  { ok: (p: string) => /[0-9]/.test(p),        msg: "a number" },
  { ok: (p: string) => /[^A-Za-z0-9]/.test(p), msg: "a symbol" },
];

export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready,    setReady]    = useState(false);
  const [expired,  setExpired]  = useState(false);
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [error,    setError]    = useState<string | null>(null);
  const [saving,   setSaving]   = useState(false);

  // supabase-js reads the recovery token from the URL and emits PASSWORD_RECOVERY
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) setReady(true);
    });
    supabase.auth.getSession().then(({ data: { session } }) => { if (session) setReady(true); });
    const t = setTimeout(() => setExpired(true), 4000);
    return () => { subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const missing = POLICY.filter(r => !r.ok(password)).map(r => r.msg);
    if (missing.length) { setError(`Password needs ${missing.join(", ")}.`); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) { setSaving(false); setError(err.message); return; }
    await supabase.auth.signOut();
    navigate("/login?reset=true", { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background:"#F8F9FB" }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link to="/" style={{ fontSize:"1.8rem",fontWeight:900,color:"#1A3A6B",letterSpacing:"-0.04em" }}>RIVER Dental</Link>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
          <div style={{ height:4,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>
          <div className="px-8 py-8">
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:16 }}>Choose a new password</h1>
            {!ready ? (
              <p style={{ color:"#6B7280",fontSize:14 }}>
                {expired
                  ? <>This reset link is invalid or has expired. <Link to="/forgot-password" style={{ color:"#1A3A6B",fontWeight:700 }}>Request a new one</Link>.</>
                  : "Verifying your reset link..."}
              </p>
            ) : (
              <form onSubmit={submit} noValidate>
                {error && <p className="text-xs mb-3" style={{ color:"#DC2626" }}>{error}</p>}
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="New password"
                  className="w-full px-3.5 py-3 rounded-xl border text-sm mb-3" style={{ borderColor:"#E8EAED" }} />
                <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Confirm new password"
                  className="w-full px-3.5 py-3 rounded-xl border text-sm mb-4" style={{ borderColor:"#E8EAED" }} />
                <button type="submit" disabled={saving}
                  className="w-full py-3 rounded-xl text-sm font-bold" style={{ background:saving?"#9CA3AF":"#1A3A6B",color:"white" }}>
                  {saving ? "Saving..." : "Update password"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
