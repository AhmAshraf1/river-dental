import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { API } from "../lib/api";


async function getToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

// ── Small in-memory GET cache ────────────────────────────────────────────────
// Keyed by token suffix + path so a different signed-in user never sees cached data.
const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { data: unknown; time: number }>();

const cacheKey = (token: string | null, path: string) =>
  `${token ? token.slice(-12) : "anon"}|${path}`;

export function clearApiCache() {
  cache.clear();
}

export function useApi<T>(path: string, deps: unknown[] = []) {
  const [data,    setData   ] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError  ] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(async (bypassCache: boolean) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const { signal } = controller;

    setError(null);
    let revalidating = false;
    try {
      const token = await getToken();
      if (signal.aborted) return;
      const key = cacheKey(token, path);

      if (!bypassCache) {
        const hit = cache.get(key);
        if (hit && Date.now() - hit.time < CACHE_TTL_MS) {
          setData(hit.data as T);
          setLoading(false);
          revalidating = true; // show cached data, refresh silently
        }
      }
      if (!revalidating) setLoading(true);

      const res = await fetch(`${API}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal,
      });
      if (!res.ok) throw new Error(`${res.status}`);
      const json = await res.json();
      if (signal.aborted) return;
      cache.set(key, { data: json, time: Date.now() });
      setData(json);
      setLoading(false);
    } catch (e: any) {
      if (signal.aborted || e?.name === "AbortError") return;
      // A failed silent refresh keeps showing the cached data instead of an error
      if (revalidating) { setLoading(false); return; }
      setError(e.message ?? "Failed to load");
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);

  useEffect(() => {
    run(false);
    return () => controllerRef.current?.abort();
  }, [run]);

  const refetch = useCallback(() => run(true), [run]);

  return { data, loading, error, refetch };
}

// One-off authenticated POST / PUT helper used by action buttons
export async function apiCall(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
): Promise<{ ok: boolean; data?: any; error?: string; details?: Record<string, string[]> }> {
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
    if (res.ok) {
      clearApiCache(); // any mutation may invalidate cached GETs
      return { ok: true, data };
    }
    return { ok: false, error: formatApiError(data), details: data?.details };
  } catch (e: any) {
    return { ok: false, error: e.message };
  }
}

/** Turns { error, details } from the API into one readable message. */
export function formatApiError(data: any): string {
  if (!data) return "Something went wrong.";
  const d = data.details;
  if (d && typeof d === "object") {
    const msgs = Object.values(d).flat().filter(Boolean) as string[];
    if (msgs.length) return msgs.join(" · ");
  }
  return data.error ?? "Something went wrong.";
}
