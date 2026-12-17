/**
 * Wraps a dynamic import so that a stale chunk after a redeploy (the old
 * index.html references hashed files that no longer exist) triggers ONE full
 * page reload instead of an error screen. A sessionStorage timestamp prevents
 * reload loops: if the import fails again within RELOAD_WINDOW_MS, the error
 * is rethrown and the route ErrorBoundary handles it.
 */
const KEY = "rd-chunk-reload-at";
const RELOAD_WINDOW_MS = 10_000;

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|ChunkLoadError/i;

function readStamp(): number {
  try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; }
}
function writeStamp(v: number | null) {
  try {
    if (v === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, String(v));
  } catch { /* storage unavailable: fall through to the error path */ }
}

export function importWithReload<T>(load: () => Promise<T>): Promise<T> {
  return load().then(
    (mod) => mod,
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      const now = Date.now();
      if (CHUNK_ERROR.test(msg) && now - readStamp() > RELOAD_WINDOW_MS) {
        writeStamp(now);
        window.location.reload();
        // Never settle: the page is about to reload.
        return new Promise<T>(() => {});
      }
      throw err;
    },
  );
}
