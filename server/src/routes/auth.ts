import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { sendEmail, templates } from "../lib/email";
import { requireTurnstile } from "../lib/turnstile";
import { nameRegex, phoneRegex, LIMITS, passwordSchema } from "../lib/validators";
export const authRouter = Router();

// ── Login ──────────────────────────────────────────
const LoginSchema = z.object({
  email:    z.string().trim().email(),
  password: z.string().min(1).max(72),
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

  if (!profile?.role || !["admin", "dentist", "dso", "provider"].includes(profile.role)) {
    res.status(403).json({ error: "This account type is no longer supported. Please contact River Dental Training support.", code: "ROLE_RETIRED" });
    return;
  }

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
const ME_COLUMNS = "id, role, first_name, last_name, email, phone, country";
const meShape = (p: any) => ({
  id:        p.id,
  email:     p.email,
  role:      p.role,
  firstName: p.first_name,
  lastName:  p.last_name,
  phone:     p.phone ?? null,
  country:   p.country ?? null,
});

// GET /auth/me
authRouter.get("/me", authenticate, async (req: AuthRequest, res) => {
  const { data: profile, error } = await supabase
    .from("users")
    .select(ME_COLUMNS)
    .eq("id", req.user!.id)
    .single();

  if (error || !profile) {
    res.status(404).json({ error: "User profile not found" });
    return;
  }

  res.json(meShape(profile));
});

// PUT /auth/me — update the caller's own profile (name, phone, country)
const UpdateMeSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(LIMITS.name).regex(nameRegex, "First name must contain letters only").optional(),
  lastName:  z.string().trim().min(1, "Last name is required").max(LIMITS.name).regex(nameRegex, "Last name must contain letters only").optional(),
  phone:     z.string().trim().min(1, "Phone number is required").regex(phoneRegex, "Valid phone number is required").optional(),
  country:   z.string().trim().min(1, "Country is required").max(LIMITS.short).optional(),
}).refine(
  d => d.firstName !== undefined || d.lastName !== undefined || d.phone !== undefined || d.country !== undefined,
  { message: "Provide at least one field to update" },
);

authRouter.put("/me", authenticate, async (req: AuthRequest, res) => {
  const parsed = UpdateMeSchema.safeParse(req.body);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    res.status(400).json({
      error:   "Validation failed",
      details: flat.formErrors.length ? { ...flat.fieldErrors, _: flat.formErrors } : flat.fieldErrors,
    });
    return;
  }

  const d = parsed.data;
  const patch: Record<string, string> = { updated_at: new Date().toISOString() };
  if (d.firstName !== undefined) patch.first_name = d.firstName;
  if (d.lastName  !== undefined) patch.last_name  = d.lastName;
  if (d.phone     !== undefined) patch.phone      = d.phone;
  if (d.country   !== undefined) patch.country    = d.country;

  const { data: profile, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", req.user!.id)
    .select(ME_COLUMNS)
    .single();

  if (error || !profile) {
    res.status(error ? 500 : 404).json({ error: error ? "Could not update profile" : "User profile not found" });
    return;
  }

  res.json(meShape(profile));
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
  password:  passwordSchema,
  role:      z.enum(["dentist", "dso", "admin", "provider"]),
  firstName: z.string().min(1),
  lastName:  z.string().min(1),
});

const SignUpSchema = z.object({
  firstName: z.string().trim().min(1,  "First name is required").max(LIMITS.name).regex(nameRegex, "First name must contain letters only"),
  lastName:  z.string().trim().min(1,  "Last name is required").max(LIMITS.name).regex(nameRegex, "Last name must contain letters only"),
  username:  z.string()
    .trim()
    .min(3,  "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers and underscores"),
  email:     z.string().trim().max(LIMITS.email).email("Valid email address is required"),
  phone:     z.string().trim().min(1,  "Phone number is required").regex(phoneRegex, "Valid phone number is required"),
  country:   z.string().trim().min(1,  "Country is required"),
  role:      z.enum(["dentist", "dso"], { error: "Role must be dentist or dso" }),
  password:  passwordSchema,
  turnstileToken: z.string().max(2048).nullish(),
});

// POST /auth/signup  — public, no authenticate middleware
authRouter.post("/signup", async (req, res) => {
  if (!(await requireTurnstile(req, res))) return;

  const parsed = SignUpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:   "Validation failed",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const d = parsed.data;

  // 1. Check if username already taken
  const { data: existingUsername } = await supabase
    .from("users")
    .select("id")
    .eq("username", d.username.toLowerCase())
    .single();

  if (existingUsername) {
    res.status(409).json({ error: "This username is already taken. Please choose another." });
    return;
  }

  // 2. Create Supabase auth user
  const { data, error: createError } = await supabase.auth.admin.createUser({
    email:          d.email.toLowerCase(),
    password:       d.password,
    email_confirm:  true,   // auto-confirm — no email verification step
    user_metadata: {
      role:       d.role,
      first_name: d.firstName,
      last_name:  d.lastName,
      username:   d.username.toLowerCase(),
      phone:      d.phone,
      country:    d.country,
    },
  });

  if (createError) {
    // Supabase returns "User already registered" when email is taken
    if (createError.message.toLowerCase().includes("already")) {
      res.status(409).json({ error: "An account with this email already exists." });
    } else {
      res.status(400).json({ error: createError.message });
    }
    return;
  }

  // 3. Update users table row (trigger already created it) with extra fields
  const { error: updateErr } = await supabase
    .from("users")
    .update({
      first_name: d.firstName,
      last_name:  d.lastName,
      username:   d.username.toLowerCase(),
      phone:      d.phone,
      country:    d.country,
      role:       d.role,
    })
    .eq("id", data.user.id);
  if (updateErr) console.error("[signup] profile update failed for", data.user.id, updateErr.message);

  // NOTE (security): approved applications are deliberately NOT auto-linked to the new account by
  // email. Signup auto-confirms emails (email_confirm: true, no verification), so anyone could register
  // with an applicant's address and receive that applicant's booking. Admins link them explicitly with
  // POST /admin/leads/:id/booking. Re-enable only once email ownership is verified before linking.

  // 4. Send welcome email
  const welcome = templates.welcomeEmail(d.firstName, d.role);
  await sendEmail({ to: d.email, ...welcome });

  res.status(201).json({ message: "Account created successfully. Please sign in." });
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