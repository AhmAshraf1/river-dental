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