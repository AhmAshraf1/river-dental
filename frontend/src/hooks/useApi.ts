import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

async function getToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export function useApi<T>(path: string, deps: unknown[] = []) {
  const [data,    setData   ] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError  ] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      const res   = await fetch(`${API}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`${res.status}`);
      setData(await res.json());
    } catch (e: any) {
      setError(e.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { data, loading, error, refetch: fetch_ };
}

// One-off authenticated POST / PUT helper used by action buttons
export async function apiCall(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const token = await getToken();
    const res   = await fetch(`${API}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return res.ok ? { ok: true, data } : { ok: false, error: data.error };
  } catch (e: any) {
    return { ok: false, error: e.message };
  }
}