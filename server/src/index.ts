import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";

import { healthRouter }           from "./routes/health";
import { destinationsRouter }     from "./routes/destinations";
import { programsRouter }         from "./routes/programs";
import { applicationsRouter }     from "./routes/applications";
import { dsoConsultationsRouter } from "./routes/dsoConsultations";
import { contactRouter }          from "./routes/contact";
import { authRouter }             from "./routes/auth";
import { adminRouter }            from "./routes/admin";
import { bookingsRouter }         from "./routes/bookings";
import { dsoRouter }              from "./routes/dso";
import { caseLogsRouter }         from "./routes/caseLogs";
import { refundsRouter }          from "./routes/refunds";
import certificateRoutes          from "./routes/certificates";
import { providerApplicationsRouter, adminProviderApplicationsRouter } from "./routes/providerApplications";
import { providerRouter }         from "./routes/provider";
import { publicLimiter, authLimiter, apiLimiter } from "./middleware/rateLimiter";
import { sanitizeBody }           from "./middleware/sanitize";
import { errorHandler }           from "./middleware/errorHandler";

dotenv.config();

const app  = express();
const PORT = process.env.PORT ?? 3001;

// Behind Railway's proxy: use the real client IP for rate limiting
app.set("trust proxy", 1);

// ── 1. CORS ─────────────────────────────────────────────────────────────────
const allowedOrigin = process.env.CLIENT_URL ?? "http://localhost:5173";

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (origin === allowedOrigin) return callback(null, true);
    callback(new Error(`CORS: origin '${origin}' not allowed`));
  },
  credentials: true,
  methods:     ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

// ── 2. Logging ───────────────────────────────────────────────────────────────
const logFormat = process.env.NODE_ENV === "production" ? "combined" : "dev";
app.use(morgan(logFormat));

// ── 3. Body parsing ──────────────────────────────────────────────────────────
app.use(express.json({ limit: "50kb" }));

// ── 4. Input sanitization ────────────────────────────────────────────────────
app.use(sanitizeBody);

// ── 5. Routes ────────────────────────────────────────────────────────────────

// Public — strict limiter
app.use("/health",            publicLimiter, healthRouter);
app.use("/destinations",      publicLimiter, destinationsRouter);
app.use("/programs",          publicLimiter, programsRouter);
app.use("/applications",      publicLimiter, applicationsRouter);
app.use("/dso-consultations", publicLimiter, dsoConsultationsRouter);
app.use("/contact",           publicLimiter, contactRouter);
app.use("/provider-applications", publicLimiter, providerApplicationsRouter);

// Auth — strictest limiter
// Strict limiter only on credential endpoints; /auth/me is called on every page load
app.use(["/auth/login", "/auth/signup"], authLimiter);
app.use("/auth", apiLimiter, authRouter);

// Protected — JWT required inside each router
// Must be mounted BEFORE /admin so these routes are matched first
app.use("/admin/provider-applications", apiLimiter, adminProviderApplicationsRouter);
app.use("/admin",        apiLimiter, adminRouter);
app.use("/bookings",     apiLimiter, bookingsRouter);
app.use("/dso",          apiLimiter, dsoRouter);
app.use("/case-logs",    apiLimiter, caseLogsRouter);
app.use("/refunds",      apiLimiter, refundsRouter);
app.use("/certificates", apiLimiter, certificateRoutes);
app.use("/provider",     apiLimiter, providerRouter);


// ── 6. 404 fallback ──────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found", code: "NOT_FOUND" });
});

// ── 7. Centralised error handler ─────────────────────────────────────────────
app.use(errorHandler);

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`✅  River Dental API [${process.env.NODE_ENV ?? "development"}]`);
  console.log(`    http://localhost:${PORT}/health`);
});