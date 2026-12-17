// Phase D: request ids, Turnstile, admin audit log, error handler.
import { describe, it, expect, vi, afterEach } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";
import { sanitizeChanges } from "../src/middleware/audit";
import { errorHandler } from "../src/middleware/errorHandler";

const contact = {
  fullName: "Jane Doe", email: "jane@example.com", phone: "+201001234567",
  subject: "General Enquiry", message: "I would like more information please.",
};

afterEach(() => {
  delete process.env.TURNSTILE_SECRET;
});

describe("request id", () => {
  it("sets a UUID X-Request-Id and exposes it via CORS", async () => {
    const res = await api().get("/nope").set("Origin", "http://localhost:5173");
    expect(res.status).toBe(404);
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers["access-control-expose-headers"]).toContain("X-Request-Id");
  });
});

describe("Turnstile (TURNSTILE_SECRET set)", () => {
  it("fails closed without a token and never writes", async () => {
    process.env.TURNSTILE_SECRET = "s";
    const res = await api().post("/contact").send(contact);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("TURNSTILE_FAILED");
    expect(db.callsFor("contact_messages")).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("fails closed when siteverify is unreachable or says no", async () => {
    process.env.TURNSTILE_SECRET = "s";
    vi.mocked(fetch).mockRejectedValueOnce(new Error("down"));
    expect((await api().post("/contact").send({ ...contact, turnstileToken: "t" })).status).toBe(400);
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ success: false })));
    expect((await api().post("/contact").send({ ...contact, turnstileToken: "t" })).status).toBe(400);
    expect(db.callsFor("contact_messages")).toHaveLength(0);
  });

  it("proceeds on success and never persists the token", async () => {
    process.env.TURNSTILE_SECRET = "s";
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ success: true })));
    db.queue("contact_messages", { data: { id: "m1" } });
    const res = await api().post("/contact").set("CF-Connecting-IP", "1.2.3.4").send({ ...contact, turnstileToken: "tok" });
    expect(res.status).toBe(201);
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toContain("challenges.cloudflare.com");
    const form = new URLSearchParams(String(init.body));
    expect(form.get("response")).toBe("tok");
    expect(form.get("remoteip")).toBe("1.2.3.4");
    expect(JSON.stringify(db.callsFor("contact_messages", "insert")[0].payload)).not.toContain("tok");
  });

  it("is skipped entirely when the secret is unset", async () => {
    db.queue("contact_messages", { data: { id: "m1" } });
    expect((await api().post("/contact").send(contact)).status).toBe(201);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("admin audit middleware", () => {
  const BOOKING = "123e4567-e89b-12d3-a456-426614174000";
  const valid = { booking_id: BOOKING, actual_cases: 3, case_types: ["Implant"], reported_by: "Dr. X" };

  it("records a successful admin mutation", async () => {
    const h = db.loginAs("a", "admin", "admin-1");
    db.queue("bookings", { data: { id: BOOKING, user_id: "u", status: "booked", minimum_cases: 2, expected_cases: 0 } });
    db.queue("case_logs", { data: null }, { data: { id: "cl" } });
    const res = await api().post("/case-logs").set("Authorization", h).send(valid);
    expect(res.status).toBe(201);
    await vi.waitFor(() => expect(db.callsFor("audit_logs", "insert")).toHaveLength(1));
    const row = db.callsFor("audit_logs", "insert")[0].payload;
    expect(row).toMatchObject({
      actor_id: "admin-1", actor_role: "admin", method: "POST", path: "/case-logs",
      entity: "case-logs", status: 201, request_id: res.headers["x-request-id"],
    });
  });

  it("does not record failed or non-admin requests", async () => {
    await api().post("/case-logs").set("Authorization", db.loginAs("a", "admin")).send({ booking_id: "x" }); // 400
    await api().post("/case-logs").set("Authorization", db.loginAs("d", "dentist")).send(valid);            // 403
    await new Promise((r) => setTimeout(r, 20));
    expect(db.callsFor("audit_logs")).toHaveLength(0);
  });

  it("redacts secret-looking keys at any depth", () => {
    const out = sanitizeChanges({
      status: "approved", password: "p", apiKey: "k",
      nested: { token: "t", ok: 1, deeper: [{ cardNumber: "4111", note: "fine" }] },
    });
    expect(out).toEqual({ status: "approved", nested: { ok: 1, deeper: [{ note: "fine" }] } });
    expect(sanitizeChanges({ password: "p" })).toBeNull();
  });
});

describe("GET /admin/audit-logs", () => {
  it("is admin-only", async () => {
    expect((await api().get("/admin/audit-logs")).status).toBe(401);
    expect((await api().get("/admin/audit-logs").set("Authorization", db.loginAs("d", "dentist"))).status).toBe(403);
  });

  it("validates and applies filters, neutralising LIKE wildcards", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().get("/admin/audit-logs?actor=not-a-uuid").set("Authorization", h)).status).toBe(400);
    expect((await api().get("/admin/audit-logs?from=2026/01/01").set("Authorization", h)).status).toBe(400);
    expect((await api().get("/admin/audit-logs?limit=500").set("Authorization", h)).status).toBe(400);

    db.queue("audit_logs", { data: [{ id: "1" }], count: 1 });
    const res = await api().get("/admin/audit-logs?entity=bookings&action=PATCH%25_x&from=2026-01-01").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [{ id: "1" }], total: 1 });
    const filters = db.callsFor("audit_logs").at(-1)!.filters;
    expect(filters).toContainEqual(["eq", ["entity", "bookings"]]);
    expect(filters).toContainEqual(["ilike", ["action", "%PATCH  x%"]]);
    expect(filters).toContainEqual(["gte", ["created_at", "2026-01-01T00:00:00Z"]]);
  });

  it("reports notInstalled when the table is missing", async () => {
    db.queue("audit_logs", { error: { message: 'relation "public.audit_logs" does not exist' } });
    const res = await api().get("/admin/audit-logs").set("Authorization", db.loginAs("a", "admin"));
    expect(res.body).toEqual({ items: [], total: 0, notInstalled: true });
  });
});

describe("errorHandler", () => {
  function run(err: any) {
    const res: any = { locals: { requestId: "rid-1" }, headersSent: false };
    res.status = vi.fn(() => res);
    res.json = vi.fn(() => res);
    errorHandler(err, { method: "GET", path: "/x", baseUrl: "" } as any, res, () => {});
    return res;
  }

  it("hides 500 details but returns the request id", () => {
    const res = run(new Error("db password=hunter2 leaked"));
    expect(res.status).toHaveBeenCalledWith(500);
    const body = res.json.mock.calls[0][0];
    expect(body).toEqual({ error: "An unexpected error occurred.", code: "INTERNAL_ERROR", requestId: "rid-1" });
  });

  it("passes 4xx messages through without a request id", () => {
    const err: any = new Error("Bad thing"); err.statusCode = 400; err.code = "BAD";
    const res = run(err);
    expect(res.json.mock.calls[0][0]).toEqual({ error: "Bad thing", code: "BAD" });
  });
});
