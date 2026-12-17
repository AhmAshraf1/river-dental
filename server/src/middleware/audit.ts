// src/middleware/audit.ts
//
// Records successful admin mutations in public.audit_logs (migration 0005).
// Fail-safe: never affects the response; all errors are swallowed.
import { Request, Response, NextFunction } from "express";
import { supabase } from "../lib/supabase";
import { keepAlive } from "../lib/keepAlive";
import { AuthRequest } from "./auth";

const MUTATING = new Set(["POST", "PATCH", "PUT", "DELETE"]);
const SENSITIVE = /password|token|secret|key|card|iban|account/i;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const MAX_CHANGES_BYTES = 2048;

let warnedMissingTable = false;

// Drops sensitive keys at ANY depth (nested objects / arrays), truncates long strings.
function redact(v: unknown, depth = 0): unknown {
  if (typeof v === "string") return v.length > 200 ? v.slice(0, 200) + "…" : v;
  if (!v || typeof v !== "object") return v;
  if (depth >= 4) return "[nested]";
  if (Array.isArray(v)) return v.slice(0, 20).map((x) => redact(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (SENSITIVE.test(k)) continue;
    out[k] = redact(x, depth + 1);
  }
  return out;
}

export function sanitizeChanges(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const out = redact(body) as Record<string, unknown>;
  if (Object.keys(out).length === 0) return null;
  if (JSON.stringify(out).length > MAX_CHANGES_BYTES) {
    return { _truncated: true, keys: Object.keys(out).slice(0, 50) };
  }
  return out;
}

export function auditAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!MUTATING.has(req.method)) return next();

  res.on("finish", () => {
    try {
      const user = (req as AuthRequest).user;
      if (!user || user.role !== "admin" || res.statusCode >= 400) return;

      const pattern = req.route?.path !== undefined
        ? `${req.baseUrl ?? ""}${req.route.path === "/" ? "" : req.route.path}`
        : req.baseUrl || req.path;
      const path = pattern || req.originalUrl.split("?")[0];
      const segments = path.split("/").filter(Boolean).filter((s) => s !== "admin" && !s.startsWith(":"));
      const entity = segments[0] ?? null;
      const entityId =
        (req.params?.id as string | undefined) ??
        req.originalUrl.split("?")[0].match(UUID_RE)?.[0] ??
        null;

      const row = {
        actor_id: user.id,
        actor_role: user.role,
        action: `${req.method} ${path}`.slice(0, 300),
        method: req.method,
        path: req.originalUrl.split("?")[0].slice(0, 300),
        entity,
        entity_id: entityId,
        status: res.statusCode,
        changes: sanitizeChanges(req.body),
        ip: (req.headers["cf-connecting-ip"] as string | undefined) ?? req.ip ?? null,
        request_id: (res.locals?.requestId as string | undefined) ?? null,
      };

      keepAlive(
        Promise.resolve(supabase.from("audit_logs").insert(row)).then(({ error }: any) => {
          if (!error) return;
          const missing = error.code === "42P01" || error.code === "PGRST205" || /audit_logs/.test(error.message ?? "");
          if (missing) {
            if (!warnedMissingTable) {
              warnedMissingTable = true;
              console.warn("[audit] audit_logs table not available — run migration 0005_audit_log.sql");
            }
          } else {
            console.warn("[audit] insert failed:", error.code ?? "", error.message ?? "");
          }
        }).catch(() => undefined)
      );
    } catch {
      /* auditing must never break a request */
    }
  });
  next();
}
