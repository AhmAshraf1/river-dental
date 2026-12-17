import type { Request, Response } from "express";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;

export interface TurnstileResult {
  ok: boolean;
  skipped?: boolean;
  codes?: string[];
}

/**
 * Verifies a Cloudflare Turnstile token.
 * - TURNSTILE_SECRET unset  -> skipped (ok) so the feature can be rolled out safely.
 * - TURNSTILE_SECRET set    -> fail closed on missing token, rejection or network error.
 */
export async function verifyTurnstile(token: string | undefined, ip?: string): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return { ok: true, skipped: true };
  if (!token || typeof token !== "string") return { ok: false, codes: ["missing-input-response"] };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    if (ip) form.set("remoteip", ip);

    const resp = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: controller.signal,
    });
    const data = (await resp.json()) as { success?: boolean; "error-codes"?: string[] };
    return { ok: data.success === true, codes: data["error-codes"] };
  } catch (err) {
    console.error("[turnstile] verification failed:", err);
    return { ok: false, codes: ["network-error"] };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Route helper: verifies body.turnstileToken and, on failure, sends the standard 400.
 * Returns true when the request may proceed.
 */
export async function requireTurnstile(req: Request, res: Response): Promise<boolean> {
  const token = typeof req.body?.turnstileToken === "string" ? req.body.turnstileToken : undefined;
  const ip = (req.headers["cf-connecting-ip"] as string | undefined) || req.ip;
  const result = await verifyTurnstile(token, ip);
  if (result.ok) return true;
  res.status(400).json({
    error: "Please complete the verification check and try again.",
    code: "TURNSTILE_FAILED",
  });
  return false;
}
