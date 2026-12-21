import { supabase } from "./supabase";
import { API } from "./api";
import { clearApiCache } from "../hooks/useApi";

export interface CodedResult<T = any> { ok: boolean; status: number; data?: T; error?: string; code?: string }

/** Like apiCall, but also returns the machine-readable `code` from error bodies. */
export async function apiCallCoded<T = any>(
  method: "POST" | "PUT" | "DELETE", path: string, body?: object,
): Promise<CodedResult<T>> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    const res = await fetch(`${API}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data: any = null;
    try { data = await res.json(); } catch { /* empty body */ }
    if (res.ok) { clearApiCache(); return { ok: true, status: res.status, data }; }
    const d = data?.details && typeof data.details === "object" ? (Object.values(data.details).flat().filter(Boolean) as string[]).join(" · ") : "";
    return { ok: false, status: res.status, code: data?.code, error: d || data?.error || "Something went wrong." };
  } catch (e: any) {
    return { ok: false, status: 0, error: e?.message ?? "Network error" };
  }
}

export const MIGRATION_MSG = "Run migration 0006_portal_improvements.sql in Supabase to enable this.";
/** Shown to DSOs and providers instead of the admin-facing migration hint. */
export const NOT_AVAILABLE_MSG = "This feature isn't available yet. Please try again later or contact the River Dental Training team.";
