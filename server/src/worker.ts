// src/worker.ts — Cloudflare Workers entry point.
//
// Runs the same Express app as src/index.ts (local dev / Node), but exposes it
// through Cloudflare's Node HTTP server compatibility layer instead of a TCP port.
import { httpServerHandler } from "cloudflare:node";
import { waitUntil } from "cloudflare:workers";
import app from "./app";
import { setWaitUntil } from "./lib/keepAlive";

setWaitUntil(waitUntil);

const PORT = 3001; // virtual port used only inside the Worker

app.listen(PORT);

export default httpServerHandler({ port: PORT });
