import { useState } from "react";
import { Link } from "react-router";
import { supabase } from "../../../lib/supabase";
import { isValidEmail } from "../../../lib/validation";

export default function ForgotPassword() {
  const [email,   setEmail]   = useState("");
  const [error,   setError]   = useState<string | null>(null);
  const [sent,    setSent]    = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email.trim())) { setError("Please enter a valid email address."); return; }
    setLoading(true);
    // Same message whether or not the account exists (no account enumeration)
    await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    setSent(true);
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
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:4 }}>Reset your password</h1>
            {sent ? (
              <p style={{ color:"#4B5563",fontSize:14,lineHeight:1.6,marginTop:12 }}>
                If an account exists for <strong>{email}</strong>, we have sent a link to reset your password. Check your inbox and spam folder.
              </p>
            ) : (
              <form onSubmit={submit} noValidate>
                <p style={{ color:"#9CA3AF",fontSize:13,marginBottom:20 }}>Enter your account email and we will send you a reset link.</p>
                {error && <p className="text-xs mb-3" style={{ color:"#DC2626" }}>{error}</p>}
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                  className="w-full px-3.5 py-3 rounded-xl border text-sm mb-4" style={{ borderColor:"#E8EAED" }} />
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
