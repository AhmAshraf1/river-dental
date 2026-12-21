import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Eye, EyeOff, Check, Circle } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { passwordIssues } from "../../../lib/validation";

const RULES = [
  { label: "At least 8 characters",  ok: (p: string) => p.length >= 8 },
  { label: "A lowercase letter",     ok: (p: string) => /[a-z]/.test(p) },
  { label: "An uppercase letter",    ok: (p: string) => /[A-Z]/.test(p) },
  { label: "A number",               ok: (p: string) => /[0-9]/.test(p) },
  { label: "A symbol",               ok: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

type Phase = "verifying" | "ready" | "expired" | "signed_in_no_link";

// Supabase puts failures in the URL hash/query (e.g. error_code=otp_expired)
function linkHasError(): boolean {
  const raw = `${window.location.hash.replace(/^#/, "")}&${window.location.search.replace(/^\?/, "")}`;
  const p = new URLSearchParams(raw);
  return !!(p.get("error") || p.get("error_code") || p.get("error_description"));
}

function friendlyError(msg: string): string {
  if (/different from the old password/i.test(msg)) return "Your new password must be different from your old password.";
  if (/weak|at least|characters/i.test(msg)) return "That password doesn't meet the security requirements.";
  if (/session|jwt|expired|not authenticated/i.test(msg)) return "Your reset link has expired. Please request a new one.";
  return msg;
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const [phase,    setPhase]    = useState<Phase>(linkHasError() ? "expired" : "verifying");
  const [email,    setEmail]    = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [saving,   setSaving]   = useState(false);
  const [mailSent, setMailSent] = useState(false);
  const readyRef = useRef(false);
  // Captured on the first render: supabase-js clears the URL hash before getSession() resolves
  const hadLinkRef = useRef(
    /access_token|type=recovery/.test(window.location.hash) || /[?&]code=/.test(window.location.search)
  );

  useEffect(() => {
    if (phase === "expired") return;
    const markReady = () => { readyRef.current = true; setPhase("ready"); };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") markReady();
    });

    // A recovery flag is set by AuthContext when the PASSWORD_RECOVERY event
    // already fired before this page mounted (e.g. redirect from the Site URL).
    let flagged = false;
    try {
      const ts = Number(sessionStorage.getItem("pw_recovery"));
      flagged = ts > 0 && Date.now() - ts < 15 * 60 * 1000; // recovery window: 15 minutes
    } catch { /* ignore */ }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (readyRef.current) return;
      if (session && flagged) { markReady(); return; }
      if (session && !flagged && !hadLinkRef.current) {
        // Signed in but arrived without a reset link — don't allow changing password blind.
        setEmail(session.user.email ?? null);
        setPhase("signed_in_no_link");
      }
    });

    // If no recovery event arrives, the link is invalid / already used
    const t = setTimeout(() => { if (!readyRef.current) setPhase(p => (p === "verifying" ? "expired" : p)); }, 8000);
    return () => { subscription.unsubscribe(); clearTimeout(t); };
  }, [phase === "expired"]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendLinkToSelf = async () => {
    if (!email) return;
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (err) setError("We couldn't send the email right now. Please try again.");
    else setMailSent(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const issues = passwordIssues(password);
    if (issues.length) { setError(`Password needs: ${issues.join(", ").toLowerCase()}.`); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setSaving(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) { setSaving(false); setError(friendlyError(err.message)); return; }
    try { sessionStorage.removeItem("pw_recovery"); } catch { /* ignore */ }
    await supabase.auth.signOut();
    navigate("/login?reset=true", { replace: true });
  };

  const inputCls = "w-full px-3.5 py-3 rounded-xl border text-sm";

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background:"#F8F9FB" }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block"><img src="/river-logo.png" alt="River Dental Training" width={220} height={50} style={{ width:220,height:"auto",margin:"0 auto" }} /></Link>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden" style={{ borderColor:"#E8EAED" }}>
          <div style={{ height:4,background:"linear-gradient(90deg,#1A3A6B,#4a90e2)" }}/>
          <div className="px-8 py-8">
            <h1 style={{ color:"#0C1B33",fontWeight:800,fontSize:"1.35rem",marginBottom:16 }}>Choose a new password</h1>

            {phase === "verifying" && <p style={{ color:"#6B7280",fontSize:14 }}>Verifying your reset link...</p>}

            {phase === "expired" && (
              <p style={{ color:"#6B7280",fontSize:14 }} role="alert">
                This reset link is invalid or has expired.{" "}
                <Link to="/forgot-password" style={{ color:"#1A3A6B",fontWeight:700 }}>Request a new one</Link>.
              </p>
            )}

            {phase === "signed_in_no_link" && (
              <div>
                <p style={{ color:"#4B5563",fontSize:14,lineHeight:1.6 }}>
                  You're signed in{email ? <> as <strong>{email}</strong></> : null}. To change your password, we'll email you a secure reset link.
                </p>
                {error && <p role="alert" className="text-xs mt-3" style={{ color:"#DC2626" }}>{error}</p>}
                {mailSent
                  ? <p role="status" className="text-sm mt-4" style={{ color:"#15803D" }}>Link sent — check your inbox.</p>
                  : <button type="button" onClick={sendLinkToSelf}
                      className="w-full py-3 rounded-xl text-sm font-bold mt-5" style={{ background:"#1A3A6B",color:"white" }}>
                      Email me a reset link
                    </button>}
              </div>
            )}

            {phase === "ready" && (
              <form onSubmit={submit} noValidate>
                {error && <p id="reset-err" role="alert" className="text-xs mb-3" style={{ color:"#DC2626" }}>{error}</p>}

                <label htmlFor="reset-password" className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color:"#6B7280" }}>New password</label>
                <div className="relative mb-3">
                  <input id="reset-password" type={showPw ? "text" : "password"} autoComplete="new-password" maxLength={72}
                    value={password} onChange={e => setPassword(e.target.value)}
                    aria-describedby={error ? "reset-err" : undefined}
                    className={inputCls} style={{ borderColor:"#E8EAED",paddingRight:44 }} />
                  <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw}
                    className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color:"#9CA3AF",background:"none",border:"none",cursor:"pointer" }}>
                    {showPw ? <EyeOff size={16}/> : <Eye size={16}/>}
                  </button>
                </div>

                <ul className="mb-4 space-y-1" aria-label="Password requirements">
                  {RULES.map(r => {
                    const ok = r.ok(password);
                    return (
                      <li key={r.label} className="flex items-center gap-2 text-xs" style={{ color: ok ? "#15803D" : "#9CA3AF" }}>
                        {ok ? <Check size={12}/> : <Circle size={12}/>} {r.label}
                      </li>
                    );
                  })}
                </ul>

                <label htmlFor="reset-confirm" className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color:"#6B7280" }}>Confirm new password</label>
                <input id="reset-confirm" type={showPw ? "text" : "password"} autoComplete="new-password" maxLength={72}
                  value={confirm} onChange={e => setConfirm(e.target.value)}
                  aria-invalid={!!(confirm && confirm !== password)} aria-describedby={confirm && confirm !== password ? "reset-confirm-err" : undefined}
                  className={`${inputCls} mb-4`} style={{ borderColor: confirm && confirm !== password ? "#DC2626" : "#E8EAED" }} />
                {confirm && confirm !== password && <p id="reset-confirm-err" className="text-xs -mt-3 mb-3" style={{ color:"#DC2626" }}>Passwords do not match.</p>}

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
