import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";

import { healthRouter }           from "./routes/health";
import { destinationsRouter }     from "./routes/destinations";
import { programsRouter }         from "./routes/programs";
import { applicationsRouter }     from "./routes/applications";
import { dsoConsultationsRouter } from "./routes/dsoConsultations";
import { authRouter } from "./routes/auth";
import { adminRouter } from "./routes/admin";
import { bookingsRouter } from "./routes/bookings";
import { dsoRouter } from "./routes/dso";
import { caseLogsRouter } from "./routes/caseLogs";
import { refundsRouter }  from "./routes/refunds";
import certificateRoutes from "./routes/certificates";
import { publicLimiter, authLimiter, apiLimiter } from "./middleware/rateLimiter";
import { sanitizeBody }   from "./middleware/sanitize";
import { errorHandler }   from "./middleware/errorHandler";
import { contactRouter } from "./routes/contact";

dotenv.config();

const app  = express();
const PORT = process.env.PORT ?? 3001;

// ── 1. CORS — locked to the exact frontend origin ──────────────────────────
const allowedOrigin = process.env.CLIENT_URL ?? "http://localhost:5173";

app.use(cors({
  origin: (origin, callback) => {
    // Allow no-origin requests (Postman, Railway health checks, curl)
    if (!origin) return callback(null, true);
    if (origin === allowedOrigin) return callback(null, true);
    callback(new Error(`CORS: origin '${origin}' not allowed`));
  },
  credentials: true,
  methods:     ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// ── 2. Logging ──────────────────────────────────────────────────────────────
// "combined" → Apache-style logs captured by Railway
// Use "dev" locally for coloured output
const logFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
app.use(morgan(logFormat));

// ── 3. Body parsing ─────────────────────────────────────────────────────────
app.use(express.json({ limit: "50kb" }));   // reject suspiciously large bodies

// ── 4. Input sanitization (runs before every route) ─────────────────────────
app.use(sanitizeBody);

// // ── Middleware ──
// app.use(cors({
//   origin:      process.env.CLIENT_URL ?? "http://localhost:5173",
//   credentials: true,
// }));
// app.use(express.json());

// // ── Routes ──
// app.use("/health",            healthRouter);
// app.use("/destinations",      destinationsRouter);
// app.use("/programs",          programsRouter);
// app.use("/applications",      applicationsRouter);
// app.use("/dso-consultations", dsoConsultationsRouter);
// app.use("/auth", authRouter);
// app.use("/admin", adminRouter);
// app.use("/bookings", bookingsRouter);
// app.use("/dso", dsoRouter);
// app.use("/case-logs", caseLogsRouter);
// app.use("/refunds",   refundsRouter);
// app.use("/certificates", certificateRoutes);

// // ── 404 fallback ──
// app.use((_req, res) => {
//   res.status(404).json({ error: "Route not found" });
// });

// // ── Global error handler ──
// app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
//   console.error("[Unhandled error]", err);
//   res.status(500).json({ error: "Internal server error" });
// });

// app.listen(PORT, () => {
//   console.log(`✅ River Dental API running on http://localhost:${PORT}`);
//   console.log(`   Health:       http://localhost:${PORT}/health`);
//   console.log(`   Destinations: http://localhost:${PORT}/destinations`);
//   console.log(`   Programs:     http://localhost:${PORT}/programs`);
//   console.log(`   Admin:        http://localhost:${PORT}/admin`);
//   console.log(`   Bookings:     http://localhost:${PORT}/bookings`);
//   console.log(`   DSO:          http://localhost:${PORT}/dso`);
//   console.log(`   Case Logs:    http://localhost:${PORT}/case-logs`);
//   console.log(`   Refunds:      http://localhost:${PORT}/refunds`);
//   console.log(`   Certificates: https://localhost:${PORT}/certificaes`);
// });

// ── 5. Routes with rate limiters ────────────────────────────────────────────

// Public — strict limiter
app.use("/health",            publicLimiter, healthRouter);
app.use("/destinations",      publicLimiter, destinationsRouter);
app.use("/programs",          publicLimiter, programsRouter);
app.use("/applications",      publicLimiter, applicationsRouter);
app.use("/dso-consultations", publicLimiter, dsoConsultationsRouter);
app.use("/contact",           publicLimiter, contactRouter);

// Auth — strictest limiter (brute-force protection)
app.use("/auth", authLimiter, authRouter);

// Protected — generous limiter (JWT required inside each router)
app.use("/admin", apiLimiter, adminRouter);

// ── 6. 404 fallback ──────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found", code: "NOT_FOUND" });
});

// ── 7. Centralised error handler (must be last) ──────────────────────────────
app.use(errorHandler);

app.listen(Number(PORT), '0.0.0.0' , () => {
  console.log(`✅  River Dental API [${process.env.NODE_ENV ?? "development"}]`);
  console.log(`    http://localhost:${PORT}/health`);
});