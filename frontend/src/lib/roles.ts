export type AppRole = "dentist" | "dso" | "admin" | "provider";

export const ROLE_HOME: Record<AppRole, string> = {
  admin: "/admin",
  dentist: "/dentist",
  dso: "/dso",
  provider: "/provider",
};

export const isAppRole = (r: unknown): r is AppRole => typeof r === "string" && r in ROLE_HOME;
