// Runs before every test file: env for app.ts / supabase / email, and global module mocks.
import { vi, beforeEach } from "vitest";
import { db } from "./helpers/fakeSupabase";

process.env.CLIENT_URL = "http://localhost:5173";
process.env.SUPABASE_URL = "http://supabase.test";
process.env.SUPABASE_SERVICE_KEY = "test-service-key";
process.env.ADMIN_EMAIL = "admin@riverdental.test";
process.env.RESEND_API_KEY = "re_test";
delete process.env.TURNSTILE_SECRET;
delete process.env.SENTRY_DSN;
delete process.env.CERT_AUTO_GENERATE;

// Never touch the network: replace the Supabase client, email sender and certificate PDFs.
vi.mock("../src/lib/supabase", async () => {
  const { fakeSupabase } = await import("./helpers/fakeSupabase");
  return { supabase: fakeSupabase };
});

vi.mock("../src/lib/email", async () => {
  const actual = await vi.importActual<typeof import("../src/lib/email")>("../src/lib/email");
  const { sendEmailMock } = await import("./helpers/fakeSupabase");
  return { ...actual, sendEmail: sendEmailMock };
});

vi.mock("../src/lib/issueCertificate", () => ({
  CERT_AUTO_GENERATE: () => false,
  createPendingCertificate: vi.fn(async () => ({ id: "cert-1" })),
  issueCertificate: vi.fn(async () => ({ id: "cert-1" })),
}));

// Pass-through rate limiters so tests never hit 429.
vi.mock("../src/middleware/rateLimiter", () => {
  const pass = (_req: any, _res: any, next: any) => next();
  return { publicLimiter: pass, authLimiter: pass, apiLimiter: pass, uploadLimiter: pass };
});

beforeEach(() => {
  db.reset();
  // Hard network guard: any un-mocked fetch (Turnstile, Sentry, ...) fails the request.
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network disabled in tests"); }));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
