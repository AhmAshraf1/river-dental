// src/index.ts — Node entry point (local dev, or any Node host).
// The Cloudflare Workers entry point is src/worker.ts; both run the app in src/app.ts.
import "dotenv/config";
import app from "./app";

const PORT = process.env.PORT ?? 3001;

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`✅  River Dental Training API [${process.env.NODE_ENV ?? "development"}]`);
  console.log(`    http://localhost:${PORT}/health`);
});
