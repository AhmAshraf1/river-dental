> **Superseded (Dec 2026):** the `clinic` role/portal was removed; case logs are recorded by admin. Read role/route tables below with that in mind.

# Phase 2 — Auth System

## Goal
Real JWT-based login, role detection, protected routes on the backend, and a working login page on the frontend that redirects based on role.

---

## New files to create

```
server/src/routes/
└── auth.ts

frontend/src/
├── context/
│   └── AuthContext.tsx
└── components/
    └── ProtectedRoute.tsx
```

---

## BACKEND

---

## Step 1 — Enable Email Auth in Supabase

1. Go to Supabase Dashboard → **Authentication → Providers**
2. Make sure **Email** is enabled (it is by default)
3. Go to **Authentication → Settings**
4. Set **"Confirm email"** to **OFF** for now (easier during development — turn back on for production)

---

## Step 2 — Create the users table trigger

When someone signs up via Supabase Auth, we need a row automatically created in our `users` table. Run this in the **SQL Editor**:

```sql
-- Function: auto-insert into public.users on new auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'dentist')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Trigger: fire after every new Supabase auth user
CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

---

## Step 3 — Seed test accounts

Run this in the Supabase SQL Editor to create one account per role. This uses Supabase's built-in function to create auth users properly:

```sql
-- Create auth users for each role
SELECT supabase_auth.create_user(
  '{"email": "admin@riverdental.com",  "password": "RiverAdmin2026!",  "email_confirm": true, "user_metadata": {"role": "admin",   "first_name": "River", "last_name": "Admin"}}'::jsonb
);
SELECT supabase_auth.create_user(
  '{"email": "dentist@riverdental.com", "password": "RiverDentist2026!", "email_confirm": true, "user_metadata": {"role": "dentist", "first_name": "Michael", "last_name": "Torres"}}'::jsonb
);
SELECT supabase_auth.create_user(
  '{"email": "dso@riverdental.com",     "password": "RiverDSO2026!",     "email_confirm": true, "user_metadata": {"role": "dso",     "first_name": "Lisa",    "last_name": "Huang"}}'::jsonb
);
SELECT supabase_auth.create_user(
  '{"email": "clinic@riverdental.com",  "password": "RiverClinic2026!",  "email_confirm": true, "user_metadata": {"role": "clinic",  "first_name": "Valentina","last_name": "Restrepo"}}'::jsonb
);
```

After running, verify in:
- **Authentication → Users** — 4 users appear
- **Table Editor → users** — 4 matching rows with correct roles

> If `supabase_auth.create_user` is not found, use the Supabase Dashboard instead:
> **Authentication → Users → Add User → Create New User**, then manually update the `role` column in the `users` table.

---

## Step 4 — src/routes/auth.ts

```typescript
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";

export const authRouter = Router();

// ── Login ──────────────────────────────────────────
const LoginSchema = z.object({
  email:    z.string().email(),
  password: z.string().min(6),
});

// POST /auth/login
authRouter.post("/login", async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:   "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { email, password } = parsed.data;

  // Sign in via Supabase Auth
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  // Fetch role from users table
  const { data: profile } = await supabase
    .from("users")
    .select("id, role, first_name, last_name, email")
    .eq("id", data.user.id)
    .single();

  res.json({
    token:        data.session.access_token,
    refreshToken: data.session.refresh_token,
    user: {
      id:        profile?.id,
      email:     profile?.email,
      role:      profile?.role,
      firstName: profile?.first_name,
      lastName:  profile?.last_name,
    },
  });
});

// ── Get current user ───────────────────────────────

// GET /auth/me
authRouter.get("/me", authenticate, async (req: AuthRequest, res) => {
  const { data: profile, error } = await supabase
    .from("users")
    .select("id, role, first_name, last_name, email")
    .eq("id", req.user!.id)
    .single();

  if (error || !profile) {
    res.status(404).json({ error: "User profile not found" });
    return;
  }

  res.json({
    id:        profile.id,
    email:     profile.email,
    role:      profile.role,
    firstName: profile.first_name,
    lastName:  profile.last_name,
  });
});

// ── Logout ─────────────────────────────────────────

// POST /auth/logout
authRouter.post("/logout", authenticate, async (_req, res) => {
  // Supabase stateless JWT — just confirm to client to clear token
  // For server-side session invalidation, use supabase.auth.admin.signOut(userId)
  res.json({ ok: true });
});

// ── Register (admin only) ──────────────────────────
const RegisterSchema = z.object({
  email:     z.string().email(),
  password:  z.string().min(8),
  role:      z.enum(["dentist", "dso", "admin", "clinic"]),
  firstName: z.string().min(1),
  lastName:  z.string().min(1),
});

// POST /auth/register
authRouter.post("/register", authenticate, async (req: AuthRequest, res) => {
  // Only admins can create new accounts
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Only admins can create accounts" });
    return;
  }

  const parsed = RegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:   "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  // Create auth user via admin API
  const { data, error } = await supabase.auth.admin.createUser({
    email:            d.email,
    password:         d.password,
    email_confirm:    true,
    user_metadata: {
      role:       d.role,
      first_name: d.firstName,
      last_name:  d.lastName,
    },
  });

  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  // Trigger already inserts the users row — just update name fields
  await supabase
    .from("users")
    .update({
      first_name: d.firstName,
      last_name:  d.lastName,
      role:       d.role,
    })
    .eq("id", data.user.id);

  res.status(201).json({ id: data.user.id, email: d.email, role: d.role });
});
```

---

## Step 5 — Register auth route in src/index.ts

Add these two lines to `index.ts`:

```typescript
// Add import at top
import { authRouter } from "./routes/auth";

// Add route (put it before the 404 fallback)
app.use("/auth", authRouter);
```

---

## FRONTEND

---

## Step 6 — Install Supabase client in frontend

```bash
cd .. # make sure you're in the frontend root, not server/
npm install @supabase/supabase-js
```

---

## Step 7 — src/lib/supabase.ts (frontend)

Create `src/lib/supabase.ts` in your **frontend** src folder:

```typescript
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY");
}

export const supabase = createClient(url, key);
```

---

## Step 8 — Update frontend .env

Add the two Supabase frontend vars:

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://your_project_id.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxx
```

---

## Step 9 — src/context/AuthContext.tsx

Create the folder `src/context/` then create this file:

```typescript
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
  role:      "dentist" | "dso" | "admin" | "clinic";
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
```

---

## Step 10 — src/components/ProtectedRoute.tsx

```typescript
import { Navigate } from "react-router";
import { useAuth } from "../context/AuthContext";

interface Props {
  children: React.ReactNode;
  allowedRoles: string[];
}

export function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, loading } = useAuth();

  // Still checking session — show nothing (avoid flash)
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm" style={{ color: "#9CA3AF" }}>Loading...</div>
      </div>
    );
  }

  // Not logged in — send to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Wrong role — send to their correct portal
  if (!allowedRoles.includes(user.role)) {
    const roleHome: Record<string, string> = {
      admin:   "/admin",
      dentist: "/dentist",
      dso:     "/dso",
      clinic:  "/clinic",
    };
    return <Navigate to={roleHome[user.role] ?? "/login"} replace />;
  }

  return <>{children}</>;
}
```

---

## Step 11 — Wrap app with AuthProvider in main.tsx

Open your `main.tsx` (or `App.tsx` — wherever `RouterProvider` lives) and wrap it:

```typescript
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { router } from "./app/routes";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>
);
```

---

## Step 12 — Update routes.ts to use ProtectedRoute

Replace the portal routes in `routes.ts` with protected versions:

```typescript
import { ProtectedRoute } from "./components/ProtectedRoute";

// Replace the dentist, dso, admin, clinic route objects:

{
  path: "/dentist",
  element: (
    <ProtectedRoute allowedRoles={["dentist"]}>
      <DentistLayout />
    </ProtectedRoute>
  ),
  children: [
    { index: true,            Component: DentistDashboard },
    { path: "program",        Component: DentistDashboard },
    { path: "commitment",     Component: DentistDashboard },
    { path: "payment",        Component: DentistDashboard },
    { path: "concierge",      Component: DentistDashboard },
    { path: "materials",      Component: DentistDashboard },
    { path: "report",         Component: DentistDashboard },
  ],
},
{
  path: "/dso",
  element: (
    <ProtectedRoute allowedRoles={["dso"]}>
      <DSOLayout />
    </ProtectedRoute>
  ),
  children: [
    { index: true,            Component: DSODashboard },
    { path: "cohorts",        Component: DSODashboard },
    { path: "completions",    Component: DSODashboard },
    { path: "reports",        Component: DSODashboard },
  ],
},
{
  path: "/admin",
  element: (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminLayout />
    </ProtectedRoute>
  ),
  children: [
    { index: true,            Component: AdminOverview },
    { path: "leads",          Component: AdminLeads },
    { path: "programs",       Component: AdminPrograms },
    { path: "cases",          Component: AdminCases },
    { path: "refunds",        Component: AdminRefunds },
    { path: "commissions",    Component: AdminCommissions },
    { path: "reps",           Component: AdminReps },
  ],
},
{
  path: "/clinic",
  element: (
    <ProtectedRoute allowedRoles={["clinic"]}>
      <ClinicPortal />
    </ProtectedRoute>
  ),
},
```

> Note: when using `element` instead of `Component`, remove the `Component:` field from the parent route object.

---

## Step 13 — Replace Login.tsx

Replace the entire `Login.tsx` with a real email/password form:

```typescript
import { useState } from "react";
import { useNavigate } from "react-router";
import { Shield, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function Login() {
  const navigate  = useNavigate();
  const { login, user } = useAuth();

  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);

  // Already logged in — redirect to their portal
  if (user) {
    const dest = { admin: "/admin", dentist: "/dentist", dso: "/dso", clinic: "/clinic" };
    navigate(dest[user.role] ?? "/", { replace: true });
  }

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

    // login() sets user in context — onAuthStateChange handles redirect
    // But we also navigate immediately based on role
    const { user: freshUser } = useAuth(); // get updated user
    // Note: user state updates async, so we redirect after a tick
  };

  // Redirect after user state updates
  // (useAuth re-renders once login() resolves)
  if (user) {
    const roleHome: Record<string, string> = {
      admin: "/admin", dentist: "/dentist", dso: "/dso", clinic: "/clinic",
    };
    navigate(roleHome[user.role] ?? "/");
  }

  const inputClass = "w-full px-4 py-3 rounded-xl border text-sm outline-none transition-all focus:border-[#1A3A6B]";
  const inputStyle = { borderColor: "#E8EAED", background: "white", color: "#0A1628" };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-16"
      style={{ background: "#F8F9FC" }}>

      {/* Logo */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-lg mb-4"
          style={{ background: "linear-gradient(135deg, #1A3A6B 0%, #0A1628 100%)" }}>
          R
        </div>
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
```

---

## Step 14 — Update DashboardLayout to use real auth

In `DashboardLayout.tsx`, replace the hardcoded name with the real user from context:

```typescript
// Add import at top
import { useAuth } from "../../context/AuthContext";

// Inside the component, replace the `role` prop usage for the name:
export function DashboardLayout({ role }: Props) {
  const { user, logout } = useAuth();
  
  // Use real name if available, fall back to mock for safety
  const displayName = user
    ? `${user.firstName} ${user.lastName}`
    : ROLE_NAMES[role];

  // Replace ROLE_NAMES[role] with displayName wherever it appears
  // Replace the Sign Out button's onClick:
  // onClick={() => { logout(); navigate("/login"); }}
}
```

---

## ✅ Phase 2 Test Checklist

### Backend tests (use Postman / curl)

**1. Login with valid credentials**
```
POST http://localhost:3001/auth/login
Content-Type: application/json

{ "email": "admin@riverdental.com", "password": "RiverAdmin2026!" }
```
Expected: `200` with `token`, `refreshToken`, and `user` object with `role: "admin"`

**2. Login with wrong password**
```
POST http://localhost:3001/auth/login
{ "email": "admin@riverdental.com", "password": "wrongpassword" }
```
Expected: `401` with `{ "error": "Invalid email or password" }`

**3. GET /auth/me with valid token**
```
GET http://localhost:3001/auth/me
Authorization: Bearer <token from test 1>
```
Expected: `200` with full user profile

**4. GET /auth/me with no token**
```
GET http://localhost:3001/auth/me
```
Expected: `401`

**5. GET /auth/me with fake token**
```
GET http://localhost:3001/auth/me
Authorization: Bearer faketoken123
```
Expected: `401`

---

### Frontend tests (in the browser)

**6. Unauthenticated redirect**
- While logged out, go to `http://localhost:5173/admin`
- Expected: redirected to `/login`

**7. Login as admin**
- Go to `/login`
- Enter `admin@riverdental.com` / `RiverAdmin2026!`
- Expected: redirected to `/admin`

**8. Login as dentist**
- Log out, go to `/login`
- Enter `dentist@riverdental.com` / `RiverDentist2026!`
- Expected: redirected to `/dentist`

**9. Wrong role redirect**
- While logged in as dentist, go to `http://localhost:5173/admin`
- Expected: redirected back to `/dentist`

**10. Sign out**
- Click Sign Out in the sidebar
- Expected: redirected to `/login`, then `/admin` redirects back to `/login`

---

## Common Issues

| Problem | Fix |
|---|---|
| `supabase_auth.create_user` not found | Use Dashboard → Authentication → Add User manually |
| Login returns 401 immediately | Email confirm is ON — disable it in Auth Settings or confirm emails manually in dashboard |
| `useAuth must be used inside AuthProvider` | `AuthProvider` is missing from `main.tsx` |
| Redirect loop on login | Check that `user` state is null on first render before login resolves |
| Users table row missing after signup | Trigger wasn't created — re-run Step 2 SQL |
| Role shows as `dentist` for admin | Trigger reads `raw_user_meta_data.role` — make sure you passed role in user_metadata when creating |
