import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
const CERT = { id: "cert-1", booking_id: "b1", pdf_url: "cert-1-1.pdf" };

describe("GET /certificates/booking/:id and /:id/pdf-url access matrix", () => {
  const certRow = { id: "cert-1", booking_id: "b1", ce_credits: 20, issued_at: "2026-01-01", pdf_url: "x.pdf", case_summary: null };

  it("admin allowed (no ownership lookups)", async () => {
    const h = db.loginAs("a", "admin");
    db.queue("certificates", { data: certRow });
    const res = await api().get("/certificates/booking/b1").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(db.callsFor("bookings")).toHaveLength(0);
  });

  it("admin gets 404 when the certificate is missing", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().get("/certificates/booking/b1").set("Authorization", h)).status).toBe(404);
  });

  it("own dentist allowed, other dentist 403 with FORBIDDEN code", async () => {
    const own = db.loginAs("d1", "dentist");
    db.queue("bookings", { data: { id: "b1" } });
    db.queue("certificates", { data: certRow });
    expect((await api().get("/certificates/booking/b1").set("Authorization", own)).status).toBe(200);

    const other = db.loginAs("d2", "dentist");
    db.queue("bookings", { data: null });
    const res = await api().get("/certificates/booking/b1").set("Authorization", other);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "Access denied", code: "FORBIDDEN" });
  });

  it("dso: own cohort ok, other dso 403", async () => {
    const own = db.loginAs("s1", "dso", "dso-user-1");
    db.queue("cohort_members", { data: [{ cohort_id: "c1", cohorts: { dso_id: "o1", dsos: { owner_id: "dso-user-1" } } }] });
    db.queue("certificates", { data: certRow });
    expect((await api().get("/certificates/booking/b1").set("Authorization", own)).status).toBe(200);

    const other = db.loginAs("s2", "dso", "dso-user-2");
    db.queue("cohort_members", { data: [{ cohort_id: "c1", cohorts: { dso_id: "o1", dsos: { owner_id: "dso-user-1" } } }] });
    const res = await api().get("/certificates/booking/b1").set("Authorization", other);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN");
  });

  it("dso with a booking in no cohort is 403", async () => {
    const h = db.loginAs("s3", "dso", "dso-user-3");
    db.queue("cohort_members", { data: [] });
    expect((await api().get("/certificates/booking/b1").set("Authorization", h)).status).toBe(403);
  });

  it("provider 403 without touching data", async () => {
    const h = db.loginAs("p", "provider");
    const res = await api().get("/certificates/booking/b1").set("Authorization", h);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: "Access denied", code: "FORBIDDEN" });
    expect(db.callsFor("certificates")).toHaveLength(0);
  });

  it("pdf-url: 404 for missing cert, 403 provider/other dentist, 200 owner and dso", async () => {
    const h = db.loginAs("p", "provider");
    expect((await api().get("/certificates/cert-1/pdf-url").set("Authorization", h)).status).toBe(404);

    db.queue("certificates", { data: CERT });
    expect((await api().get("/certificates/cert-1/pdf-url").set("Authorization", h)).status).toBe(403);

    const d2 = db.loginAs("d2", "dentist");
    db.queue("certificates", { data: CERT });
    db.queue("bookings", { data: null });
    expect((await api().get("/certificates/cert-1/pdf-url").set("Authorization", d2)).status).toBe(403);

    const d1 = db.loginAs("d1", "dentist");
    db.queue("certificates", { data: CERT });
    db.queue("bookings", { data: { id: "b1" } });
    const ok = await api().get("/certificates/cert-1/pdf-url").set("Authorization", d1);
    expect(ok.status).toBe(200);
    expect(ok.body.url).toBe("http://signed.test/x");

    const s = db.loginAs("s", "dso", "dso-u");
    db.queue("certificates", { data: CERT });
    db.queue("cohort_members", { data: [{ cohort_id: "c", cohorts: { dso_id: "o", dsos: { owner_id: "dso-u" } } }] });
    expect((await api().get("/certificates/cert-1/pdf-url").set("Authorization", s)).status).toBe(200);
  });
});

describe("GET /dso/certificates", () => {
  it.each(["dentist", "provider", "admin"])("forbids %s", async (role) => {
    const h = db.loginAs("x", role);
    expect((await api().get("/dso/certificates").set("Authorization", h)).status).toBe(403);
  });

  it("requires auth", async () => {
    expect((await api().get("/dso/certificates")).status).toBe(401);
  });

  it("returns the shape using one members query and one certificates query", async () => {
    const h = db.loginAs("s", "dso");
    db.queue("dsos", { data: { id: "dso-1" } });
    db.queue("cohorts", { data: [{ id: "c1" }, { id: "c2" }] });
    db.queue("cohort_members", { data: [{ booking_id: "b1" }, { booking_id: "b2" }, { booking_id: "b1" }, { booking_id: null }] });
    db.queue("certificates", { data: [{ id: "cert-1", booking_id: "b1", issued_at: "2026-02-01T00:00:00Z", ce_credits: 24 }] });
    const res = await api().get("/dso/certificates").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ bookingId: "b1", certificateId: "cert-1", issuedAt: "2026-02-01T00:00:00Z", ceCredits: 24 }]);
    expect(db.callsFor("cohort_members")).toHaveLength(1);
    const certCalls = db.callsFor("certificates");
    expect(certCalls).toHaveLength(1);
    expect(certCalls[0].filters).toContainEqual(["in", ["booking_id", ["b1", "b2"]]]);
  });

  it("returns [] when the DSO has no cohorts or no members", async () => {
    const h = db.loginAs("s", "dso");
    db.queue("dsos", { data: { id: "dso-1" } });
    db.queue("cohorts", { data: [] });
    expect((await api().get("/dso/certificates").set("Authorization", h)).body).toEqual([]);

    db.queue("dsos", { data: { id: "dso-1" } });
    db.queue("cohorts", { data: [{ id: "c1" }] });
    db.queue("cohort_members", { data: [] });
    expect((await api().get("/dso/certificates").set("Authorization", h)).body).toEqual([]);
    expect(db.callsFor("certificates")).toHaveLength(0);
  });
});

describe("provider applicant masking", () => {
  const project = (status: string) => ({
    id: `p-${status}`, status, start_date: null, value: 100, created_at: "2026-01-01", updated_at: "2026-01-02",
    cancellation_reason: null, proposals: null, users: { first_name: "Jane", last_name: "Doe" },
  });

  it("/provider/projects masks until confirmed or completed", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov" } });
    db.queue("provider_projects", { data: ["awaiting_admin", "awaiting_applicant", "confirmed", "completed"].map(project) });
    const res = await api().get("/provider/projects").set("Authorization", h);
    expect(res.status).toBe(200);
    const names = Object.fromEntries(res.body.map((p: any) => [p.status, p.applicantName]));
    expect(names).toEqual({
      awaiting_admin: "Applicant (pending match)",
      awaiting_applicant: "Applicant (pending match)",
      confirmed: "Jane Doe",
      completed: "Jane Doe",
    });
    expect(JSON.stringify(res.body.filter((p: any) => p.status === "awaiting_admin"))).not.toContain("Jane");
  });

  it("/provider/requests reveals name/email only once the proposal is accepted", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov" } });
    const app = { first_name: "Jane", last_name: "Doe", email: "j@x.com" };
    db.queue("provider_requests", { data: [
      { id: "r1", status: "proposal_submitted", applications: app },
      { id: "r2", status: "accepted", applications: app },
    ] });
    db.queue("proposals", { data: [
      { id: "pa", request_id: "r1", status: "sent_to_applicant", submitted_at: "2026-01-02" },
      { id: "pb", request_id: "r2", status: "accepted", submitted_at: "2026-01-01" },
    ] });
    const res = await api().get("/provider/requests").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.map((r: any) => [r.applicantName, r.applicantEmail])).toEqual([
      ["Applicant (pending match)", null],
      ["Jane Doe", "j@x.com"],
    ]);
  });

  it("/provider/history masks cancelled projects, shows completed", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov" } });
    db.queue("provider_projects", { data: [project("completed"), project("cancelled")] });
    const res = await api().get("/provider/history").set("Authorization", h);
    expect(res.body.map((p: any) => p.applicantName)).toEqual(["Jane Doe", "Applicant (pending match)"]);
  });
});

describe("GET /bookings/me and /bookings/me/all", () => {
  const b = (id: string, over: any = {}) => ({
    id, user_id: "u", program_title: `Prog ${id}`, destination: "Cairo", dates: null, status: "booked",
    payment_status: "pending", created_at: "2026-01-01T00:00:00Z", total_price: 1000, deposit_amount: 200,
    programs: { subtitle: "sub" }, applications: null, ...over,
  });

  it("picks the nearest upcoming booking over the oldest, computes daysUntil", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [
      b("old", { created_at: "2025-01-01T00:00:00Z", dates: `${iso(-200)} to ${iso(-190)}`, status: "active" }),
      b("far", { created_at: "2026-02-01T00:00:00Z", applications: { date_start: iso(90) } }),
      b("soon", { created_at: "2026-03-01T00:00:00Z", dates: `Starts ${iso(10)}` }),
      b("done", { created_at: "2026-04-01T00:00:00Z", status: "completed", dates: iso(2) }),
    ] });
    db.queue("users", { data: { first_name: "A", last_name: "B", email: "a@b.c" } });
    const res = await api().get("/bookings/me").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.bookingId).toBe("soon");
    expect(res.body.program.daysUntil).toBe(10);
    expect(res.body.program.subtitle).toBe("sub");
    expect(res.body.payment.remaining).toBe(800);
  });

  it("prefers application.date_start over bookings.dates", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [b("x", { dates: iso(50), applications: [{ date_start: iso(5) }] })] });
    const res = await api().get("/bookings/me").set("Authorization", h);
    expect(res.body.program.daysUntil).toBe(5);
  });

  it("falls back to most recent active/booked, then most recent of any status; daysUntil null/min 0", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [
      b("a", { created_at: "2026-01-01T00:00:00Z", dates: iso(-30), status: "booked" }),
      b("c", { created_at: "2026-05-01T00:00:00Z", status: "completed" }),
      b("p", { created_at: "2026-02-01T00:00:00Z", dates: iso(-3), status: "active" }),
    ] });
    const r1 = await api().get("/bookings/me").set("Authorization", h);
    expect(r1.body.bookingId).toBe("p");
    expect(r1.body.program.daysUntil).toBe(0);

    db.queue("bookings", { data: [b("c1", { created_at: "2026-01-01T00:00:00Z", status: "completed" }), b("c2", { created_at: "2026-06-01T00:00:00Z", status: "cancelled" })] });
    const r2 = await api().get("/bookings/me").set("Authorization", h);
    expect(r2.body.bookingId).toBe("c1"); // completed preferred over a newer cancelled booking
    expect(r2.body.program.daysUntil).toBeNull();
  });

  it("/me/materials uses the same booking as /me", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [
      b("old", { created_at: "2025-01-01T00:00:00Z", dates: iso(-200), status: "active" }),
      b("soon", { created_at: "2026-03-01T00:00:00Z", dates: iso(10) }),
    ] });
    db.queue("materials", { data: [] });
    const res = await api().get("/bookings/me/materials").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(db.callsFor("materials")[0].filters).toContainEqual(["eq", ["booking_id", "soon"]]);
  });

  it("404 when the dentist has no bookings", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [] });
    expect((await api().get("/bookings/me").set("Authorization", h)).status).toBe(404);
  });

  it("/me/all returns newest-first shape with hasCertificate from one query", async () => {
    const h = db.loginAs("d", "dentist");
    db.queue("bookings", { data: [
      b("n", { dates: iso(7), applications: null, payment_status: "paid" }),
      b("o", { dates: "TBD" }),
    ] });
    db.queue("certificates", { data: [{ booking_id: "o" }] });
    const res = await api().get("/bookings/me/all").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { bookingId: "n", programTitle: "Prog n", destination: "Cairo", dates: iso(7), status: "booked", paymentStatus: "paid", startDate: iso(7), daysUntil: 7, hasCertificate: false },
      { bookingId: "o", programTitle: "Prog o", destination: "Cairo", dates: "TBD", status: "booked", paymentStatus: "pending", startDate: null, daysUntil: null, hasCertificate: true },
    ]);
    expect(db.callsFor("certificates")).toHaveLength(1);
    expect(db.callsFor("certificates")[0].filters).toContainEqual(["in", ["booking_id", ["n", "o"]]]);
  });

  it("/me/all is dentist-only", async () => {
    const h = db.loginAs("s", "dso");
    expect((await api().get("/bookings/me/all").set("Authorization", h)).status).toBe(403);
  });
});
