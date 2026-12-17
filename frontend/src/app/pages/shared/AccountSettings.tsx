import { useEffect, useId, useState } from "react";
import { Check, Circle, Eye, EyeOff, LogOut } from "lucide-react";
import { Country } from "country-state-city";
import { supabase } from "../../../lib/supabase";
import { useApi, apiCall } from "../../../hooks/useApi";
import { isValidName, isRequired, passwordIssues, LIMITS } from "../../../lib/validation";
import { isValidPhone, normalizePhone } from "../../../lib/phone";
import CountryPhoneFields, { type CountryPhoneValue } from "../../components/ui/CountryPhoneFields";
import AppModal from "../../components/ui/AppModal";

interface Me {
  id: string; email: string; role: string;
  firstName: string; lastName: string;
  phone?: string | null; country?: string | null;
}

const RULES = [
  { label: "At least 8 characters", ok: (p: string) => p.length >= 8 },
  { label: "A lowercase letter",    ok: (p: string) => /[a-z]/.test(p) },
  { label: "An uppercase letter",   ok: (p: string) => /[A-Z]/.test(p) },
  { label: "A number",              ok: (p: string) => /[0-9]/.test(p) },
  { label: "A symbol",              ok: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

const inputCls = "w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all focus:border-[#C9A84C]";
const labelCls = "block text-sm font-semibold mb-1.5";
const card = "bg-white rounded-2xl border p-5 sm:p-6";

function isoForCountry(name: string): string {
  if (!name) return "";
  const c = Country.getAllCountries().find(x => x.name === name || (name === "USA" && x.isoCode === "US"));
  return c?.isoCode ?? "";
}

function Notice({ kind, children, id }: { kind: "ok" | "err"; children: React.ReactNode; id?: string }) {
  return (
    <p id={id} role={kind === "err" ? "alert" : "status"} className="text-sm mt-3"
       style={{ color: kind === "err" ? "#DC2626" : "#15803D" }}>{children}</p>
  );
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} role="alert" className="text-xs mt-1" style={{ color: "#DC2626" }}>{msg}</p> : null;
}

const primaryBtn = (disabled: boolean): React.CSSProperties => ({
  background: disabled ? "#9CA3AF" : "#1A3A6B", color: "white",
});

export default function AccountSettings() {
  const { data: me, loading, error } = useApi<Me>("/auth/me");

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 style={{ color: "#0C1B33", fontWeight: 800, fontSize: "1.5rem" }}>Account settings</h1>
        <p className="text-sm mt-1" style={{ color: "#6B7280" }}>Manage your profile, password and signed-in devices.</p>
      </div>

      {loading && <p className="text-sm" style={{ color: "#6B7280" }} role="status">Loading your account...</p>}
      {error && !me && <Notice kind="err">We couldn't load your account. Please refresh the page.</Notice>}

      {me && (
        <>
          <ProfileCard me={me} />
          <PasswordCard email={me.email} />
          <SessionsCard />
        </>
      )}
    </div>
  );
}

// ── Profile ─────────────────────────────────────────
function ProfileCard({ me }: { me: Me }) {
  const uid = useId();
  const [firstName, setFirstName] = useState(me.firstName ?? "");
  const [lastName,  setLastName]  = useState(me.lastName ?? "");
  const [cp, setCp] = useState<CountryPhoneValue>({
    country: me.country ?? "", countryCode: isoForCountry(me.country ?? ""), phone: me.phone ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Re-sync if the profile reloads
  useEffect(() => {
    setFirstName(me.firstName ?? ""); setLastName(me.lastName ?? "");
    setCp({ country: me.country ?? "", countryCode: isoForCountry(me.country ?? ""), phone: me.phone ?? "" });
  }, [me.firstName, me.lastName, me.country, me.phone]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!isRequired(firstName)) e.firstName = "First name is required";
    else if (!isValidName(firstName)) e.firstName = "First name must contain letters only";
    if (!isRequired(lastName)) e.lastName = "Last name is required";
    else if (!isValidName(lastName)) e.lastName = "Last name must contain letters only";
    if (!isRequired(cp.country)) e.country = "Country is required";
    if (!isRequired(cp.phone)) e.phone = "Phone number is required";
    else if (!isValidPhone(cp.phone)) e.phone = "Enter a valid phone number";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setMsg(null);
    if (!validate()) return;
    setSaving(true);
    const res = await apiCall("PUT", "/auth/me", {
      firstName: firstName.trim(), lastName: lastName.trim(),
      phone: normalizePhone(cp.phone), country: cp.country.trim(),
    });
    if (!res.ok) { setSaving(false); setMsg({ kind: "err", text: res.error ?? "Could not save your profile." }); return; }
    // AuthContext has no refresh(); a token refresh fires onAuthStateChange, which re-fetches /auth/me
    try { await supabase.auth.refreshSession(); } catch { /* non-fatal */ }
    setSaving(false);
    setMsg({ kind: "ok", text: "Profile saved." });
  };

  const fId = `${uid}-first`, lId = `${uid}-last`, eId = `${uid}-email`;
  const border = (k: string) => (errors[k] ? "#DC2626" : "#E8EAED");

  return (
    <form onSubmit={save} noValidate className={card} style={{ borderColor: "#E8EAED" }} aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.05rem" }} className="mb-4">Profile</h2>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={fId} className={labelCls} style={{ color: "#374151" }}>First name *</label>
            <input id={fId} className={inputCls} style={{ borderColor: border("firstName"), color: "#0C1B33" }}
              value={firstName} maxLength={LIMITS.name} autoComplete="given-name"
              onChange={e => setFirstName(e.target.value)}
              aria-invalid={!!errors.firstName} aria-describedby={errors.firstName ? `${fId}-err` : undefined} />
            <FieldError id={`${fId}-err`} msg={errors.firstName} />
          </div>
          <div>
            <label htmlFor={lId} className={labelCls} style={{ color: "#374151" }}>Last name *</label>
            <input id={lId} className={inputCls} style={{ borderColor: border("lastName"), color: "#0C1B33" }}
              value={lastName} maxLength={LIMITS.name} autoComplete="family-name"
              onChange={e => setLastName(e.target.value)}
              aria-invalid={!!errors.lastName} aria-describedby={errors.lastName ? `${lId}-err` : undefined} />
            <FieldError id={`${lId}-err`} msg={errors.lastName} />
          </div>
        </div>
        <div>
          <label htmlFor={eId} className={labelCls} style={{ color: "#374151" }}>Email</label>
          <input id={eId} className={inputCls} style={{ borderColor: "#E8EAED", background: "#F9FAFB", color: "#6B7280" }}
            value={me.email} readOnly aria-describedby={`${eId}-hint`} />
          <p id={`${eId}-hint`} className="text-xs mt-1" style={{ color: "#9CA3AF" }}>Email can't be changed here. Contact support if you need to update it.</p>
        </div>
        <CountryPhoneFields
          value={cp}
          onChange={patch => setCp(v => ({ ...v, ...patch }))}
          countryError={errors.country}
          phoneError={errors.phone}
        />
      </div>
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-lg text-sm font-bold w-full sm:w-auto" style={primaryBtn(saving)}>
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
    </form>
  );
}

// ── Password ────────────────────────────────────────
function PasswordCard({ email }: { email: string }) {
  const uid = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const mismatch = !!confirm && confirm !== next;

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setMsg(null);
    if (!current) { setMsg({ kind: "err", text: "Enter your current password." }); return; }
    const issues = passwordIssues(next);
    if (issues.length) { setMsg({ kind: "err", text: `New password needs: ${issues.join(", ").toLowerCase()}.` }); return; }
    if (next !== confirm) { setMsg({ kind: "err", text: "Passwords do not match." }); return; }
    if (next === current) { setMsg({ kind: "err", text: "Your new password must be different from your current one." }); return; }

    setBusy(true);
    const { error: verifyErr } = await supabase.auth.signInWithPassword({ email, password: current });
    if (verifyErr) { setBusy(false); setMsg({ kind: "err", text: "Your current password is incorrect." }); return; }
    const { error: updErr } = await supabase.auth.updateUser({ password: next });
    // A new password ends sessions on other devices (best-effort)
    if (!updErr) await supabase.auth.signOut({ scope: "others" }).catch(() => {});
    setBusy(false);
    if (updErr) {
      const t = /different from the old password/i.test(updErr.message)
        ? "Your new password must be different from your current one."
        : /weak|at least|characters/i.test(updErr.message)
          ? "That password doesn't meet the security requirements."
          : "We couldn't update your password. Please try again.";
      setMsg({ kind: "err", text: t });
      return;
    }
    setCurrent(""); setNext(""); setConfirm(""); setShow(false);
    setMsg({ kind: "ok", text: "Password updated." });
  };

  const type = show ? "text" : "password";
  const cId = `${uid}-cur`, nId = `${uid}-new`, kId = `${uid}-conf`;

  return (
    <form onSubmit={submit} noValidate className={card} style={{ borderColor: "#E8EAED" }} aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.05rem" }} className="mb-4">Password</h2>
      <div className="space-y-4">
        <div>
          <label htmlFor={cId} className={labelCls} style={{ color: "#374151" }}>Current password</label>
          <input id={cId} type={type} autoComplete="current-password" maxLength={72} className={inputCls}
            style={{ borderColor: "#E8EAED", color: "#0C1B33" }} value={current} onChange={e => setCurrent(e.target.value)} />
        </div>
        <div>
          <label htmlFor={nId} className={labelCls} style={{ color: "#374151" }}>New password</label>
          <div className="relative">
            <input id={nId} type={type} autoComplete="new-password" maxLength={72} className={inputCls}
              style={{ borderColor: "#E8EAED", color: "#0C1B33", paddingRight: 44 }}
              value={next} onChange={e => setNext(e.target.value)} aria-describedby={`${nId}-rules`} />
            <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Hide passwords" : "Show passwords"} aria-pressed={show}
              className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "#9CA3AF", background: "none", border: "none", cursor: "pointer" }}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <ul id={`${nId}-rules`} className="mt-2 space-y-1" aria-label="Password requirements">
            {RULES.map(r => {
              const ok = r.ok(next);
              return (
                <li key={r.label} className="flex items-center gap-2 text-xs" style={{ color: ok ? "#15803D" : "#9CA3AF" }}>
                  {ok ? <Check size={12} /> : <Circle size={12} />} {r.label}
                </li>
              );
            })}
          </ul>
        </div>
        <div>
          <label htmlFor={kId} className={labelCls} style={{ color: "#374151" }}>Confirm new password</label>
          <input id={kId} type={type} autoComplete="new-password" maxLength={72} className={inputCls}
            style={{ borderColor: mismatch ? "#DC2626" : "#E8EAED", color: "#0C1B33" }}
            value={confirm} onChange={e => setConfirm(e.target.value)}
            aria-invalid={mismatch} aria-describedby={mismatch ? `${kId}-err` : undefined} />
          <FieldError id={`${kId}-err`} msg={mismatch ? "Passwords do not match." : undefined} />
        </div>
      </div>
      <div className="mt-5">
        <button type="submit" disabled={busy} className="px-6 py-2.5 rounded-lg text-sm font-bold w-full sm:w-auto" style={primaryBtn(busy)}>
          {busy ? "Updating..." : "Update password"}
        </button>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
    </form>
  );
}

// ── Sessions ────────────────────────────────────────
function SessionsCard() {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    setOpen(false);
    setMsg(error
      ? { kind: "err", text: "We couldn't sign out your other devices. Please try again." }
      : { kind: "ok", text: "Signed out of all other devices. This device stays signed in." });
  };

  return (
    <section className={card} style={{ borderColor: "#E8EAED" }} aria-labelledby={`${uid}-h`}>
      <h2 id={`${uid}-h`} style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.05rem" }} className="mb-1">Sessions</h2>
      <p className="text-sm mb-4" style={{ color: "#6B7280" }}>
        Signed in somewhere you don't recognise or on a shared device? Sign out everywhere except here.
      </p>
      <button type="button" onClick={() => { setMsg(null); setOpen(true); }}
        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold border w-full sm:w-auto"
        style={{ borderColor: "#1A3A6B", color: "#1A3A6B", background: "white" }}>
        <LogOut size={14} /> Sign out of other devices
      </button>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <AppModal
        open={open} onClose={() => setOpen(false)} busy={busy} size="sm"
        title="Sign out of other devices?"
        description="Every other browser or device will be signed out. You'll stay signed in here."
        footer={({ requestClose }) => (
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
            <button type="button" onClick={requestClose} disabled={busy}
              className="px-5 py-2 rounded-lg text-sm font-semibold border" style={{ borderColor: "#E8EAED", color: "#374151" }}>
              Cancel
            </button>
            <button type="button" onClick={run} disabled={busy}
              className="px-5 py-2 rounded-lg text-sm font-bold" style={primaryBtn(busy)}>
              {busy ? "Signing out..." : "Sign out other devices"}
            </button>
          </div>
        )}
      >
        <p className="text-sm" style={{ color: "#4B5563" }}>This can't be undone, but those devices can sign in again at any time.</p>
      </AppModal>
    </section>
  );
}
