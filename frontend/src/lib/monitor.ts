// Optional error monitoring. @sentry/react is loaded dynamically ONLY when
// VITE_SENTRY_DSN is set, so there is no bundle/runtime cost otherwise.
type SentryModule = typeof import("@sentry/react");

let sentry: SentryModule | null = null;
let pending: unknown[] = [];

export function initMonitoring(): void {
  const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();
  if (!dsn) return;
  import("@sentry/react")
    .then((mod) => {
      mod.init({
        dsn,
        environment: import.meta.env.MODE,
        tracesSampleRate: 0,
        // Reset/sign-in links carry tokens in the query or hash: never send them
        beforeSend(event) {
          const strip = (u?: string) => (u ? u.split(/[?#]/)[0] : u);
          if (event.request) { event.request.url = strip(event.request.url); delete event.request.query_string; }
          return event;
        },
        beforeBreadcrumb(b) {
          const d = b.data as Record<string, unknown> | undefined;
          if (d) for (const k of ["url", "from", "to"]) if (typeof d[k] === "string") d[k] = (d[k] as string).split(/[?#]/)[0];
          return b;
        },
      });
      sentry = mod;
      pending.forEach((e) => mod.captureException(e));
      pending = [];
    })
    .catch(() => { /* monitoring must never break the app */ });
}

export function captureError(err: unknown): void {
  try {
    if (sentry) sentry.captureException(err);
    else if (import.meta.env.VITE_SENTRY_DSN && pending.length < 20) pending.push(err);
    if (import.meta.env.DEV) console.error("[captureError]", err);
  } catch { /* ignore */ }
}
