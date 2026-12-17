// src/routes/adminUsers.ts — mounted (admin only) at /admin/users.
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { authenticate, AuthRequest } from "../middleware/auth";
import { requireRole } from "../middleware/requireRole";
import { escapeLike } from "../lib/migration";

export const adminUsersRouter = Router();
adminUsersRouter.use(authenticate as any);
adminUsersRouter.use(requireRole("admin") as any);

const uuid = z.string().uuid();
const ROLES = ["dentist", "dso", "provider", "admin"] as const;
// Workers free plan allows 50 subrequests per request; auth + users query use ~3, so cap the
// number of per-row auth lookups well below that.
const MAX_DISABLED_LOOKUPS = 40;
const BAN_FOREVER = "876000h"; // ~100 years

const ListQuery = z.object({
  role: z.enum(ROLES).optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

// GET /admin/users?role=&q=&limit=&offset=
// `disabled` is read from Supabase Auth (banned_until) with getUserById, in parallel, for the
// returned page only. That is exact for any user count (listUsers would page through every auth
// user and parse a huge payload on a 10 ms CPU budget). Rows beyond the first 40 of a page get
// `disabled: null` (unknown) to stay under the Workers subrequest cap; the default page is 25.
adminUsersRouter.get("/", async (req, res) => {
  const parsed = ListQuery.safeParse(req.query);
  if (!parsed.success) { res.status(400).json({ error: "Invalid query", details: parsed.error.flatten().fieldErrors }); return; }
  const { role, q, limit, offset } = parsed.data;

  let query = supabase
    .from("users")
    .select("id, first_name, last_name, email, role, phone, country, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (role) query = query.eq("role", role);
  if (q) {
    // Strip characters that would break the or() grammar, then escape LIKE wildcards.
    const term = escapeLike(q.replace(/[,()"\\*]/g, " ").trim());
    if (term) query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,email.ilike.%${term}%`);
  }
  const { data, error, count } = await query;
  if (error) { res.status(500).json({ error: "Failed to load users" }); return; }
  const rows = (data ?? []) as any[];

  const now = Date.now();
  const disabled = await Promise.all(rows.map(async (u, i): Promise<boolean | null> => {
    if (i >= MAX_DISABLED_LOOKUPS) return null;
    try {
      const { data: au, error: e } = await supabase.auth.admin.getUserById(u.id);
      if (e || !au?.user) return null;
      const until = (au.user as any).banned_until as string | null | undefined;
      return !!until && new Date(until).getTime() > now;
    } catch { return null; }
  }));

  res.json({
    items: rows.map((u, i) => ({
      id: u.id,
      firstName: u.first_name ?? null,
      lastName: u.last_name ?? null,
      email: u.email,
      role: u.role,
      phone: u.phone ?? null,
      country: u.country ?? null,
      createdAt: u.created_at,
      disabled: disabled[i],
    })),
    total: count ?? rows.length,
  });
});

// PUT /admin/users/:id/role
const RoleSchema = z.object({ role: z.enum(ROLES) }).strict();

adminUsersRouter.put("/:id/role", async (req: AuthRequest, res) => {
  if (!uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  if (req.params.id === req.user!.id) { res.status(400).json({ error: "You cannot change your own role", code: "SELF" }); return; }
  const parsed = RoleSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Validation failed", details: parsed.error.flatten().fieldErrors }); return; }
  const { data, error } = await supabase
    .from("users").update({ role: parsed.data.role, updated_at: new Date().toISOString() })
    .eq("id", req.params.id).select("id, role").maybeSingle();
  if (error) { res.status(500).json({ error: "Failed to update role" }); return; }
  if (!data) { res.status(404).json({ error: "User not found", code: "NOT_FOUND" }); return; }
  res.json({ id: data.id, role: data.role });
});

async function setBan(req: AuthRequest, res: any, disable: boolean) {
  if (!uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  if (disable && req.params.id === req.user!.id) {
    res.status(400).json({ error: "You cannot disable your own account", code: "SELF" }); return;
  }
  const { error } = await supabase.auth.admin.updateUserById(req.params.id as string, {
    ban_duration: disable ? BAN_FOREVER : "none",
  } as any);
  if (error) {
    const notFound = (error as any).status === 404 || /not found/i.test(error.message ?? "");
    res.status(notFound ? 404 : 500).json({ error: notFound ? "User not found" : "Failed to update account", code: notFound ? "NOT_FOUND" : undefined });
    return;
  }
  res.json({ id: req.params.id, disabled: disable });
}

// PUT /admin/users/:id/disable  — a banned user cannot sign in or refresh; an already-issued access
// token keeps working until it expires (Supabase JWT lifetime).
adminUsersRouter.put("/:id/disable", (req: AuthRequest, res) => setBan(req, res, true));
// PUT /admin/users/:id/enable
adminUsersRouter.put("/:id/enable", (req: AuthRequest, res) => setBan(req, res, false));

// POST /admin/users/:id/reset-password
adminUsersRouter.post("/:id/reset-password", async (req, res) => {
  if (!uuid.safeParse(req.params.id).success) { res.status(400).json({ error: "Invalid id" }); return; }
  const { data: user } = await supabase.from("users").select("email").eq("id", req.params.id).maybeSingle();
  if (!user?.email) { res.status(404).json({ error: "User not found", code: "NOT_FOUND" }); return; }
  const clientUrl = (process.env.CLIENT_URL ?? "http://localhost:5173").replace(/\/+$/, "");
  const { error } = await supabase.auth.resetPasswordForEmail(user.email, { redirectTo: `${clientUrl}/reset-password` });
  if (error) {
    const limited = (error as any).status === 429;
    res.status(limited ? 429 : 500).json({ error: limited ? "Too many reset emails; try again later" : "Failed to send reset email" });
    return;
  }
  res.json({ sent: true });
});
