import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";

// Roles that may use the API. Any other value (e.g. retired roles) is refused.
const ACTIVE_ROLES = new Set(["admin", "dentist", "dso", "provider"]);

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export async function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid authorization header" });
    return;
  }

  const token = authHeader.split("Bearer ")[1];

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  // An admin-disabled account is refused at once, even with a token issued before the ban
  const bannedUntil = (user as { banned_until?: string | null }).banned_until;
  if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
    res.status(403).json({ error: "This account has been disabled.", code: "ACCOUNT_DISABLED" });
    return;
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile?.role) {
    res.status(403).json({ error: "User profile not found. Contact support." });
    return;
  }

  if (!ACTIVE_ROLES.has(profile.role)) {
    res.status(403).json({
      error: "This account type is no longer supported. Please contact River Dental Training support.",
      code: "ROLE_RETIRED",
    });
    return;
  }

  req.user = {
    id: user.id,
    email: user.email ?? "",
    role: profile.role,
  };

  next();
}