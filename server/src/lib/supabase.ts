import { createClient, SupabaseClient } from "@supabase/supabase-js";

// The client is created lazily on first use. On Cloudflare Workers, secrets are
// only reliably available once a request is being handled, not at module load.
let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_KEY;

    if (!url || !key) {
      throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY");
    }

    // Server-side service client: no session persistence or token-refresh timers.
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const c = getClient();
    const value = (c as any)[prop];
    return typeof value === "function" ? value.bind(c) : value;
  },
});
