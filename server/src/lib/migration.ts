// Helpers for features that depend on migration 0006 (and other manually-run migrations).
import type { Response } from "express";

/** True when a PostgREST/Postgres error means a table or column does not exist yet. */
export function isMissingSchema(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" || error.code === "PGRST205" ||
    error.code === "42703" || error.code === "PGRST204" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

export function migrationRequired(res: Response): void {
  res.status(503).json({ error: "Run migration 0006 to enable this feature.", code: "MIGRATION_REQUIRED" });
}

/** Escapes LIKE wildcards so user input is matched literally. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}
