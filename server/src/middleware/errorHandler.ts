import { Request, Response, NextFunction } from "express";
import { reportError } from "../lib/monitor";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

// Central error handler — MUST have 4 args so Express recognises it
export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode ?? 500;
  const code       = err.code       ?? "INTERNAL_ERROR";
  const requestId  = res.locals?.requestId as string | undefined;

  if (statusCode >= 500) {
    // Structured line (+ Sentry when configured); never sends stack traces to clients
    reportError(err, { req, res, status: statusCode, code });
  } else {
    console.warn(JSON.stringify({
      level: "warn", time: new Date().toISOString(), requestId,
      method: req.method, path: req.path, status: statusCode, code,
      // body-parser messages can echo request content: log only our own messages
      message: (err as { type?: string }).type ? "(parser error)" : err.message,
    }));
  }

  if (res.headersSent) return;

  res.status(statusCode).json({
    error: statusCode >= 500 ? "An unexpected error occurred." : (err.message ?? "Request failed."),
    code,
    ...(statusCode >= 500 && requestId ? { requestId } : {}),
  });
}

// Helper — throw from any route handler: throw createError(403, "Forbidden", "FORBIDDEN")
export function createError(statusCode: number, message: string, code: string): AppError {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  err.code       = code;
  return err;
}
