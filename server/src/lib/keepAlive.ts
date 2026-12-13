// src/lib/keepAlive.ts
//
// On Cloudflare Workers, work that is still running after the response has been
// sent (fire-and-forget emails, certificate issuing, RPC calls) can be cancelled
// unless it is registered with `waitUntil`. worker.ts registers the real
// implementation; on plain Node (local dev / Railway) this is a no-op passthrough.
type WaitUntil = (promise: Promise<unknown>) => void;

let impl: WaitUntil | null = null;

export function setWaitUntil(fn: WaitUntil): void {
  impl = fn;
}

export function keepAlive<T>(work: PromiseLike<T>): Promise<T> {
  const promise = Promise.resolve(work);
  if (impl) {
    try {
      // Errors are handled by the caller; this copy only keeps the request alive.
      impl(promise.then(() => undefined, () => undefined));
    } catch {
      /* called outside a request context — nothing to extend */
    }
  }
  return promise;
}
