// src/lib/monitor.ts
//
// Error reporting. Always writes ONE structured JSON line (shows up in Workers Logs);
// optionally forwards a minimal event to Sentry when SENTRY_DSN is set.
// Never logs request bodies, headers or tokens.
import type { Request, Response } from "express";
import { keepAlive } from "./keepAlive";

export interface ReportContext {
  req?: Request;
  res?: Response;
  status?: number;
  code?: string;
}

function routeOf(req?: Request): string {
  if (!req) return "";
  const pattern = req.route?.path;
  return pattern !== undefined ? `${req.baseUrl ?? ""}${pattern}` : req.path;
}

function parseFrames(stack?: string) {
  if (!stack) return [];
  const frames: { function: string; filename: string; lineno?: number; colno?: number }[] = [];
  for (const line of stack.split("\n").slice(1, 40)) {
    const m = line.trim().match(/^at (?:(.*?) \()?(.*?)(?::(\d+))?(?::(\d+))?\)?$/);
    if (!m) continue;
    frames.push({
      function: m[1] || "<anonymous>",
      filename: m[2],
      lineno: m[3] ? Number(m[3]) : undefined,
      colno: m[4] ? Number(m[4]) : undefined,
    });
  }
  // Sentry expects oldest frame first
  return frames.reverse();
}

function sendToSentry(dsn: string, err: Error, line: Record<string, unknown>): Promise<unknown> | null {
  let url: URL;
  try { url = new URL(dsn); } catch { return null; }
  const key = url.username;
  // DSN path is "[/prefix]/<projectId>": keep any prefix, project id is the last segment
  const parts = url.pathname.split("/").filter(Boolean);
  const project = parts.pop();
  if (!key || !project) return null;
  const prefix = parts.length ? `/${parts.join("/")}` : "";

  const eventId = crypto.randomUUID().replace(/-/g, "");
  const sentAt = new Date().toISOString();
  const event = {
    event_id: eventId,
    timestamp: sentAt,
    platform: "javascript",
    level: "error",
    environment: process.env.NODE_ENV ?? "production",
    server_name: "river-dental-api",
    tags: { route: String(line.route ?? ""), status: String(line.status ?? ""), requestId: String(line.requestId ?? "") },
    user: line.userId ? { id: String(line.userId) } : undefined,
    exception: {
      values: [{ type: err.name || "Error", value: err.message, stacktrace: { frames: parseFrames(err.stack) } }],
    },
  };
  const body =
    JSON.stringify({ event_id: eventId, sent_at: sentAt }) + "\n" +
    JSON.stringify({ type: "event" }) + "\n" +
    JSON.stringify(event);

  return fetch(`${url.protocol}//${url.host}${prefix}/api/${project}/envelope/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${key}`,
    },
    body,
  });
}

export function reportError(err: unknown, ctx: ReportContext = {}): void {
  try {
    const e: Error = err instanceof Error ? err : new Error(String(err));
    const req = ctx.req as (Request & { user?: { id?: string; role?: string }; id?: string }) | undefined;
    const line = {
      level: "error",
      time: new Date().toISOString(),
      requestId: ctx.res?.locals?.requestId ?? req?.id,
      method: req?.method,
      route: routeOf(req),
      status: ctx.status,
      code: ctx.code,
      message: e.message,
      userId: req?.user?.id,
      role: req?.user?.role,
    };
    // Stack (no request data) kept in Workers Logs so 500s are debuggable without Sentry
    console.error(JSON.stringify({ ...line, stack: e.stack?.split("\n").slice(0, 12).join("\n") }));

    const dsn = process.env.SENTRY_DSN;
    if (dsn) {
      const p = sendToSentry(dsn, e, line);
      if (p) keepAlive(p.catch(() => undefined));
    }
  } catch {
    /* reporting must never throw */
  }
}
