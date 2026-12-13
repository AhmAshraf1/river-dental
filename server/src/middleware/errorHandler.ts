import { Request, Response, NextFunction } from "express";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

// Central error handler — MUST have 4 args so Express recognises it
export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode ?? 500;
  const code       = err.code       ?? "INTERNAL_ERROR";

  // Always log (shows up in Workers logs); never send stack traces to clients
  console.error("[Error]", _req.method, _req.path, err.stack ?? err.message);

  if (res.headersSent) return;

  res.status(statusCode).json({
    error: statusCode >= 500 ? "An unexpected error occurred." : (err.message ?? "Request failed."),
    code,
  });
}

// Helper — throw from any route handler: throw createError(403, "Forbidden", "FORBIDDEN")
export function createError(statusCode: number, message: string, code: string): AppError {
  const err: AppError = new Error(message);
  err.statusCode = statusCode;
  err.code       = code;
  return err;
}