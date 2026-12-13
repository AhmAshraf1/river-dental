// Minimal typings for the Cloudflare runtime modules used by src/worker.ts.
// (Avoids pulling in all of @cloudflare/workers-types, which conflicts with @types/node.)
declare module "cloudflare:node" {
  export function httpServerHandler(options: { port: number }): {
    fetch(request: unknown, env?: unknown, ctx?: unknown): Promise<unknown>;
  };
}

declare module "cloudflare:workers" {
  export function waitUntil(promise: Promise<unknown>): void;
}
