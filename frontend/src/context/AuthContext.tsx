import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { API } from "../lib/api";
import { supabase } from "../lib/supabase";
import { clearApiCache } from "../hooks/useApi";
import { AppRole, isAppRole } from "../lib/roles";

// ── Types ──────────────────────────────────────────
export interface AuthUser {
  id:        string;
  email:     string;
  role:      AppRole;
  firstName: string;
  lastName:  string;
}

interface AuthContextValue {
  user:     AuthUser | null;
  loading:  boolean;
  login:    (email: string, password: string) => Promise<{ error?: string }>;
  logout:   () => Promise<void>;
}

type ProfileResult = { profile: AuthUser } | { profile: null; retired?: boolean; error?: string };

const RETIRED_MESSAGE = "This account type is no longer supported. Please contact River Dental Training support.";

// ── Context ────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

// ── Provider ───────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true); // true on mount while we check session

  // Fetch the full user profile from our API using the Supabase token
  async function fetchProfile(token: string): Promise<ProfileResult> {
    try {
      const res = await fetch(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (res.status === 403 && body?.code === "ROLE_RETIRED") {
          return { profile: null, retired: true, error: body.error ?? RETIRED_MESSAGE };
        }
        if (res.status === 403 && body?.code === "ACCOUNT_DISABLED") {
          // Same sign-out path as a retired role, with the disabled message
          return { profile: null, retired: true, error: body.error ?? "This account has been disabled." };
        }
        return { profile: null };
      }
      const profile = await res.json();
      if (!isAppRole(profile?.role)) return { profile: null, retired: true, error: RETIRED_MESSAGE };
      return { profile };
    } catch {
      return { profile: null };
    }
  }

  // Applies a profile lookup to state; signs out accounts whose role was retired
  async function applyProfile(result: ProfileResult) {
    if (result.profile) { setUser(result.profile); return; }
    setUser(null);
    if ("retired" in result && result.retired) await supabase.auth.signOut();
  }

  // On mount — check if there's an existing Supabase session
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.access_token) {
        await applyProfile(await fetchProfile(session.access_token));
      }
      setLoading(false);
    });

    // Listen for auth state changes (login, logout, token refresh, password recovery)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // If Supabase sent the user to the Site URL instead of /reset-password,
        // make sure they still land on the reset form.
        if (event === "PASSWORD_RECOVERY") {
          try { sessionStorage.setItem("pw_recovery", String(Date.now())); } catch { /* ignore */ }
          if (window.location.pathname !== "/reset-password") {
            window.location.replace("/reset-password");
            return;
          }
        }
        // A normal sign-in or sign-out ends any pending recovery window
        if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
          try { sessionStorage.removeItem("pw_recovery"); } catch { /* ignore */ }
        }
        // Don't call Supabase inside this callback (deadlock risk) — defer.
        setTimeout(async () => {
          if (session?.access_token) {
            await applyProfile(await fetchProfile(session.access_token));
          } else {
            setUser(null);
          }
        }, 0);
      }
    );

    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Login — uses Supabase directly, then fetches profile from our API
  async function login(
    email: string,
    password: string
  ): Promise<{ error?: string }> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error || !data.session) {
      return { error: "Invalid email or password" };
    }

    const result = await fetchProfile(data.session.access_token);
    if (!result.profile) {
      if ("retired" in result && result.retired) {
        await supabase.auth.signOut();
        return { error: result.error ?? RETIRED_MESSAGE };
      }
      return { error: "Account found but profile missing. Contact support." };
    }

    setUser(result.profile);
    return {};
  }

  // Logout
  async function logout() {
    await supabase.auth.signOut();
    clearApiCache(); // drop cached GET data from this session on shared devices
    // Unsent provider proposal drafts (pricing/terms) must not outlive the session on a shared device.
    try {
      const stale: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("rd_proposal_draft_")) stale.push(k);
      }
      stale.forEach((k) => localStorage.removeItem(k));
    } catch { /* storage unavailable */ }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
