import { Request, Response, NextFunction } from "express";
import xss from "xss";

// Recursively clean all strings in an object
function cleanObject(obj: unknown): unknown {
  if (typeof obj === "string") return xss(obj.trim());
  if (Array.isArray(obj))      return obj.map(cleanObject);
  if (obj !== null && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, cleanObject(v)])
    );
  }
  return obj; // number, boolean, null — leave untouched
}

export function sanitizeBody(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === "object") {
    req.body = cleanObject(req.body);
  }
  next();
}