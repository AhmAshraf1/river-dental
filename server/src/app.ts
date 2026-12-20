import express from "express";
import cors from "cors";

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
import { adminBookingsRouter } from "./routes/adminBookings";
import { adminDsosRouter, adminCohortsRouter, adminCohortMembersRouter, adminAssociateRequestsRouter } from "./routes/adminDsos";
import { adminUsersRouter }       from "./routes/adminUsers";
import { adminEnquiriesRouter }   from "./routes/adminEnquiries";
import certificateRoutes          from "./routes/certificates";
import { providerApplicationsRouter, adminProviderApplicationsRouter } from "./routes/providerApplications";
import { providerRouter }         from "./routes/provider";
import { publicLimiter, authLimiter, apiLimiter, uploadLimiter } from "./middleware/rateLimiter";
import { sanitizeBody }           from "./middleware/sanitize";
import { errorHandler }           from "./middleware/errorHandler";
import { auditAdmin }             from "./middleware/audit";

const app = express();

// Behind a proxy (Cloudflare / Railway): use the forwarded client IP
app.set("trust proxy", 1);

// ── 0. Request id ────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  const id = crypto.randomUUID();
  (req as any).id = id;
  res.locals.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
});

// ── 1. CORS ─────────────────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => {
    // Read per request: on Cloudflare Workers env vars are not reliable at module load
    // CLIENT_URL is the main site; ALLOWED_ORIGINS (comma-separated, optional) keeps
    // extra origins working, e.g. the old workers.dev address during a domain move.
    const norm = (u: string) => u.trim().replace(/\/+$/, "");
    const allowed = [process.env.CLIENT_URL ?? "http://localhost:5173", ...(process.env.ALLOWED_ORIGINS ?? "").split(",")]
      .map(norm).filter(Boolean);
    if (!origin) return callback(null, true);
    if (allowed.includes(norm(origin))) return callback(null, true);
    callback(new Error(`CORS: origin '${origin}' not allowed`));
  },
  credentials: true,
  methods:     ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["X-Request-Id"],
}));

// ── 2. Logging ───────────────────────────────────────────────────────────────
// Minimal request logger. (morgan compiles its format with `new Function`, which the
// Workers runtime forbids, so a tiny equivalent is used instead.)
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
});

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
app.use("/provider-applications/upload-url", uploadLimiter);
app.use("/provider-applications", publicLimiter, providerApplicationsRouter);

// Auth — strictest limiter
// Strict limiter only on credential endpoints; /auth/me is called on every page load
app.use(["/auth/login", "/auth/signup"], authLimiter);
app.use("/auth", apiLimiter, authRouter);

// Protected — JWT required inside each router
// Must be mounted BEFORE /admin so these routes are matched first
app.use("/admin/provider-applications", apiLimiter, auditAdmin, adminProviderApplicationsRouter);
app.use("/admin/bookings", apiLimiter, auditAdmin, adminBookingsRouter);
app.use("/admin/dsos", apiLimiter, auditAdmin, adminDsosRouter);
app.use("/admin/cohorts", apiLimiter, auditAdmin, adminCohortsRouter);
app.use("/admin/cohort-members", apiLimiter, auditAdmin, adminCohortMembersRouter);
app.use("/admin/associate-requests", apiLimiter, auditAdmin, adminAssociateRequestsRouter);
app.use("/admin/users", apiLimiter, auditAdmin, adminUsersRouter);
app.use("/admin/enquiries", apiLimiter, auditAdmin, adminEnquiriesRouter);
app.use("/admin",        apiLimiter, auditAdmin, adminRouter);
app.use("/bookings",     apiLimiter, bookingsRouter);
app.use("/dso",          apiLimiter, dsoRouter);
app.use("/case-logs",    apiLimiter, auditAdmin, caseLogsRouter);
app.use("/refunds",      apiLimiter, auditAdmin, refundsRouter);
app.use("/certificates", apiLimiter, auditAdmin, certificateRoutes);
app.use("/provider",     apiLimiter, providerRouter);


// ── 6. 404 fallback ──────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found", code: "NOT_FOUND" });
});

// ── 7. Centralised error handler ─────────────────────────────────────────────
app.use(errorHandler);

export default app;
