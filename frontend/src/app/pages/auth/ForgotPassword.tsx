import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { supabase } from "../../../lib/supabase";
import { isValidEmail } from "../../../lib/validation";
import { useAuth } from "../../../context/AuthContext";

const COOLDOWN_SECONDS = 60;

export default function ForgotPassword() {
  const [params] = useSearchParams();
  const { user } = useAuth();

  const [email,    setEmail]    = useState(params.get("email") ?? "");
  const [error,    setError]    = useState<string | null>(null);
  const [sent,     setSent]     = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Prefill with the signed-in user's email when nothing was passed in the link
  useEffect(() => {
    if (!email && user?.email) setEmail(user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError(null);
    const clean = email.trim().toLowerCase();
    if (!isValidEmail(clean)) { setError("Please enter a valid email address."); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(clean, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);

    // Unknown accounts return success too, so the success message never reveals
    // whether an account exists. Only surface rate-limit / transport failures.
    if (err) {
      if ((err as any).status === 429 || /rate limit|too many/i.test(err.message)) {
        setError("Too many requests. Please wait a minute and try again.");
      } else {
        setError("We couldn't send the email right now. Please try again.");
      }
      return;
    }
    setSent(true);
    setCooldown(COOLDOWN_SECONDS);
  };

  const submit = (e: React.FormEvent) => { e.preventDefault(); void send(); };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background:"#F8F9FB" }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block"><img src="/river-logo.png" alt="River Dental Training" width={220} height={50} style={{ width:220,height:"auto",margin:"0 auto" }} /></Link>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
          <div style={{ height:4,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>
          <div className="px-8 py-8">
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:4 }}>Reset your password</h1>
            {sent ? (
              <div>
                <p style={{ color:"#4B5563",fontSize:14,lineHeight:1.6,marginTop:12 }} role="status">
                  If an account exists for <strong>{email.trim()}</strong>, we have sent a link to reset your password. Check your inbox and spam folder.
                </p>
                {error && <p role="alert" className="text-xs mt-3" style={{ color:"#DC2626" }}>{error}</p>}
                <button type="button" onClick={() => void send()} disabled={loading || cooldown > 0}
                  className="w-full py-3 rounded-xl text-sm font-bold mt-5 border"
                  style={{ borderColor:"#1A3A6B",color:cooldown>0||loading?"#9CA3AF":"#1A3A6B",background:"white" }}>
                  {loading ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
                </button>
                <button type="button" onClick={() => { setSent(false); setCooldown(0); }}
                  className="w-full text-xs mt-3" style={{ color:"#6B7280",background:"none",border:"none",cursor:"pointer" }}>
                  Use a different email
                </button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <p style={{ color:"#9CA3AF",fontSize:13,marginBottom:20 }}>Enter your account email and we will send you a reset link.</p>
                {error && <p id="forgot-err" role="alert" className="text-xs mb-3" style={{ color:"#DC2626" }}>{error}</p>}
                <label htmlFor="forgot-email" className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color:"#6B7280" }}>
                  Email Address
                </label>
                <input id="forgot-email" type="email" autoComplete="email" maxLength={254}
                  value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                  aria-invalid={!!error} aria-describedby={error ? "forgot-err" : undefined}
                  className="w-full px-3.5 py-3 rounded-xl border text-sm mb-4" style={{ borderColor:error?"#DC2626":"#E8EAED" }} />
                <button type="submit" disabled={loading}
                  className="w-full py-3 rounded-xl text-sm font-bold" style={{ background:loading?"#9CA3AF":"#1A3A6B",color:"white" }}>
                  {loading ? "Sending..." : "Send reset link"}
                </button>
              </form>
            )}
            <p className="text-center text-sm mt-5"><Link to="/login" style={{ color:"#1A3A6B",fontWeight:700 }}>Back to sign in</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}
