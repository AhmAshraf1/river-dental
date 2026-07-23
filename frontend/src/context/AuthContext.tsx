import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
  } from "react";
  import { supabase } from "../lib/supabase";
  
  // ── Types ──────────────────────────────────────────
  export interface AuthUser {
    id:        string;
    email:     string;
    role:      "dentist" | "dso" | "admin" | "clinic" | "provider";
    firstName: string;
    lastName:  string;
  }
  
  interface AuthContextValue {
    user:     AuthUser | null;
    loading:  boolean;
    login:    (email: string, password: string) => Promise<{ error?: string }>;
    logout:   () => Promise<void>;
  }
  
  // ── Context ────────────────────────────────────────
  const AuthContext = createContext<AuthContextValue | null>(null);
  
  // ── Provider ───────────────────────────────────────
  export function AuthProvider({ children }: { children: ReactNode }) {
    const [user,    setUser]    = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true); // true on mount while we check session
  
    const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";
  
    // Fetch the full user profile from our API using the Supabase token
    async function fetchProfile(token: string): Promise<AuthUser | null> {
      try {
        const res = await fetch(`${API}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    }
  
    // On mount — check if there's an existing Supabase session
    useEffect(() => {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session?.access_token) {
          const profile = await fetchProfile(session.access_token);
          setUser(profile);
        }
        setLoading(false);
      });
  
      // Listen for auth state changes (login, logout, token refresh)
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        async (event, session) => {
          if (session?.access_token) {
            const profile = await fetchProfile(session.access_token);
            setUser(profile);
          } else {
            setUser(null);
          }
        }
      );
  
      return () => subscription.unsubscribe();
    }, []);
  
    // Login — uses Supabase directly, then fetches profile from our API
    async function login(
      email: string,
      password: string
    ): Promise<{ error?: string }> {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
  
      if (error || !data.session) {
        return { error: "Invalid email or password" };
      }
  
      const profile = await fetchProfile(data.session.access_token);
      if (!profile) {
        return { error: "Account found but profile missing. Contact support." };
      }
  
      setUser(profile);
      return {};
    }
  
    // Logout
    async function logout() {
      await supabase.auth.signOut();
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