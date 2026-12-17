import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const P1 = "11111111-1111-4111-8111-111111111111";
const R1 = "55555555-5555-4555-8555-555555555555";
const CR1 = "66666666-6666-4666-8666-666666666666";

const provider = () => db.loginAs("prov", "provider", "prov-user");
const admin = () => db.loginAs("adm", "admin", "admin-id");
const missing = { error: { message: 'relation "provider_change_requests" does not exist', code: "42P01" } };
const missingCol = { error: { message: "column provider_requests.decline_reason does not exist", code: "42703" } };

describe("POST /provider/requests/:id/decline", () => {
  const url = `/provider/requests/${R1}/decline`;

  it("401 without a token and 403 for non-providers", async () => {
    expect((await api().post(url).send({})).status).toBe(401);
    expect((await api().post(url).set("Authorization", db.loginAs("d", "dentist")).send({})).status).toBe(403);
  });

  it("declines a routed request with a reason", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_requests", { data: { id: R1, status: "routed" } }, { data: null });
    const res = await api().post(url).set("Authorization", h).send({ reason: "  Fully booked " });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: R1, status: "declined" });
    const upd = db.callsFor("provider_requests", "update")[0];
    expect(upd.payload).toMatchObject({ status: "declined", decline_reason: "Fully booked" });
    expect(upd.payload.declined_at).toBeTruthy();
    expect(upd.filters).toContainEqual(["eq", ["provider_id", P1]]);
  });

  it("404 when the request is not this provider's", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_requests", { data: null });
    expect((await api().post(url).set("Authorization", h).send({})).status).toBe(404);
    expect(db.callsFor("provider_requests", "update")).toHaveLength(0);
  });

  it("409 NOT_DECLINABLE when not routed", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_requests", { data: { id: R1, status: "proposal_submitted" } });
    const res = await api().post(url).set("Authorization", h).send({});
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("NOT_DECLINABLE");
    expect(db.callsFor("provider_requests", "update")).toHaveLength(0);
  });

  it("400 for an over-long reason", async () => {
    const h = provider();
    expect((await api().post(url).set("Authorization", h).send({ reason: "x".repeat(1001) })).status).toBe(400);
  });

  it("falls back to status-only when the decline columns are missing", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_requests", { data: { id: R1, status: "routed" } }, missingCol, { data: null });
    const res = await api().post(url).set("Authorization", h).send({ reason: "no" });
    expect(res.status).toBe(200);
    const updates = db.callsFor("provider_requests", "update");
    expect(updates).toHaveLength(2);
    expect(updates[1].payload).toMatchObject({ status: "declined" });
    expect(updates[1].payload.decline_reason).toBeUndefined();
  });
});

describe("POST /provider/profile-change-requests", () => {
  const url = "/provider/profile-change-requests";

  it("403 for non-providers", async () => {
    expect((await api().post(url).set("Authorization", db.loginAs("d", "dentist")).send({ phone: "+201001234567" })).status).toBe(403);
  });

  it.each([
    ["empty body", {}],
    ["only a note", { note: "hello" }],
    ["bad email", { email: "nope" }],
    ["bad phone", { phone: "x" }],
    ["too many specialties", { specialties: Array.from({ length: 21 }, (_, i) => `s${i}`) }],
    ["long specialty", { specialties: ["x".repeat(61)] }],
    ["long capacity note", { capacityNote: "x".repeat(501) }],
    ["long note", { phone: "+201001234567", note: "x".repeat(1001) }],
  ])("400 for %s", async (_l, body) => {
    const h = provider();
    const res = await api().post(url).set("Authorization", h).send(body);
    expect(res.status).toBe(400);
    expect(db.callsFor("provider_change_requests")).toHaveLength(0);
  });

  it("creates a pending request with only the provided fields", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_change_requests", { data: null }, { data: { id: CR1, changes: { phone: "+201001234567", specialties: ["Implants"] }, status: "pending", created_at: "t" } });
    const res = await api().post(url).set("Authorization", h)
      .send({ phone: "+201001234567", specialties: ["Implants"], payoutDetailsReady: false });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: CR1, status: "pending" });
    const ins = db.callsFor("provider_change_requests", "insert")[0].payload;
    expect(ins).toMatchObject({ provider_id: P1, requested_by: "prov-user", status: "pending" });
    expect(ins.changes).toEqual({ phone: "+201001234567", specialties: ["Implants"], payoutDetailsReady: false });
  });

  it("409 PENDING_EXISTS", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_change_requests", { data: { id: "old" } });
    const res = await api().post(url).set("Authorization", h).send({ country: "Egypt" });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("PENDING_EXISTS");
    expect(db.callsFor("provider_change_requests", "insert")).toHaveLength(0);
  });

  it("503 MIGRATION_REQUIRED when the table is missing", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_change_requests", missing);
    const res = await api().post(url).set("Authorization", h).send({ country: "Egypt" });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("MIGRATION_REQUIRED");
  });
});

describe("GET /provider/profile-change-requests", () => {
  const url = "/provider/profile-change-requests";

  it("lists own requests, shaped, scoped to the provider", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_change_requests", { data: [{ id: CR1, changes: { phone: "1" }, status: "rejected", admin_notes: "no", created_at: "t", decided_at: "t2" }] });
    const res = await api().get(url).set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([{ id: CR1, changes: { phone: "1" }, status: "rejected", adminNotes: "no", createdAt: "t", decidedAt: "t2" }]);
    expect(db.callsFor("provider_change_requests")[0].filters).toContainEqual(["eq", ["provider_id", P1]]);
  });

  it("returns notInstalled when the table is missing", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_change_requests", missing);
    const res = await api().get(url).set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });
});

describe("GET /provider/earnings range", () => {
  it("defaults to 6 months and keeps month/earnings", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_earnings", { data: [] });
    const res = await api().get("/provider/earnings").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(6);
    expect(res.body[0]).toMatchObject({ earnings: 0, paid: 0, pending: 0, payoutStatus: null });
    expect(typeof res.body[0].month).toBe("string");
  });

  it.each([["3m", 3], ["12m", 12]])("range=%s gives %i buckets", async (range, n) => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_earnings", { data: [] });
    const res = await api().get(`/provider/earnings?range=${range}`).set("Authorization", h);
    expect(res.body).toHaveLength(n);
  });

  it("range=all spans from the earliest row and sums paid/pending", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_earnings", { data: [
      { amount: 100, period: "2025-01-01", paid_status: "paid" },
      { amount: 50, period: "2025-01-01", paid_status: "pending" },
    ] });
    const res = await api().get("/provider/earnings?range=all").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ key: "2025-01", earnings: 150, paid: 100, pending: 50, payoutStatus: "partial" });
    expect(res.body.length).toBeGreaterThan(12);
    expect(db.callsFor("provider_earnings")[0].filters.some(f => f[0] === "gte")).toBe(false);
  });

  it("from/to bound the query and buckets", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("provider_earnings", { data: [{ amount: 10, period: "2025-03-01", paid_status: "paid" }] });
    const res = await api().get("/provider/earnings?from=2025-02-01&to=2025-04-30").set("Authorization", h);
    expect(res.body.map((r: any) => r.key)).toEqual(["2025-02", "2025-03", "2025-04"]);
    expect(res.body[1]).toMatchObject({ earnings: 10, payoutStatus: "paid" });
    const f = db.callsFor("provider_earnings")[0].filters;
    expect(f).toContainEqual(["gte", ["period", "2025-02-01"]]);
    expect(f).toContainEqual(["lte", ["period", "2025-04-30"]]);
  });

  it("400 for malformed dates", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    expect((await api().get("/provider/earnings?from=yesterday").set("Authorization", h)).status).toBe(400);
  });
});

describe("admin provider change requests", () => {
  const base = "/admin/provider-applications/change-requests";

  it.each([
    ["get", base],
    ["put", `${base}/${CR1}/approve`],
    ["put", `${base}/${CR1}/reject`],
  ])("%s %s is 403 for non-admin and 401 without a token", async (method, path) => {
    expect((await (api() as any)[method](path).set("Authorization", provider()).send({})).status).toBe(403);
    expect((await (api() as any)[method](path).send({})).status).toBe(401);
    expect(db.callsFor("provider_change_requests")).toHaveLength(0);
  });

  it("lists with provider name and current values", async () => {
    const h = admin();
    db.queue("provider_change_requests", { data: [{ id: CR1, provider_id: P1, changes: { phone: "2", payoutDetailsReady: true, capacityNote: "x" }, status: "pending", admin_notes: null, created_at: "t", decided_at: null }] });
    db.queue("providers", { data: [{ id: P1, name: "Acme", phone: "1", payout_details_status: "pending" }] });
    const res = await api().get(`${base}?status=pending`).set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({
      id: CR1, providerId: P1, providerName: "Acme", status: "pending",
      current: { phone: "1", payoutDetailsReady: false },
    });
    expect(res.body.items[0].current.capacityNote).toBeUndefined();
    expect(db.callsFor("provider_change_requests")[0].filters).toContainEqual(["eq", ["status", "pending"]]);
  });

  it("400 for a bad status filter; notInstalled when table missing", async () => {
    const h = admin();
    expect((await api().get(`${base}?status=bogus`).set("Authorization", h)).status).toBe(400);
    db.queue("provider_change_requests", missing);
    const res = await api().get(base).set("Authorization", h);
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });

  it("approve applies the allowed fields to providers, then marks approved", async () => {
    const h = admin();
    db.queue("provider_change_requests",
      { data: { id: CR1, provider_id: P1, status: "pending", changes: {
        contactName: "Ann", contactRole: "Dir", email: "a@x.com", phone: "+201001234567", country: "Egypt",
        specialties: ["Implants"], payoutDetailsReady: true, capacityNote: "2/mo", note: "hi" } } },
      { data: { id: CR1, status: "approved", decided_at: "t" } });
    db.queue("providers", { data: { id: P1, profile_completion: { credentials: true, payout_details: false } } }, { data: null });
    const res = await api().put(`${base}/${CR1}/approve`).set("Authorization", h).send({});
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("approved");
    const patch = db.callsFor("providers", "update")[0].payload;
    expect(patch).toEqual({
      contact_name: "Ann", contact_role: "Dir", email: "a@x.com", phone: "+201001234567", country: "Egypt",
      specialties: ["Implants"], payout_details_status: "complete",
      profile_completion: { credentials: true, payout_details: true },
    });
    expect(db.callsFor("provider_change_requests", "update")[0].payload).toMatchObject({ status: "approved" });
  });

  it("approve 404 / 409 guards do not touch providers", async () => {
    const h = admin();
    db.queue("provider_change_requests", { data: null });
    expect((await api().put(`${base}/${CR1}/approve`).set("Authorization", h).send({})).status).toBe(404);
    db.queue("provider_change_requests", { data: { id: CR1, provider_id: P1, status: "approved", changes: {} } });
    expect((await api().put(`${base}/${CR1}/approve`).set("Authorization", h).send({})).status).toBe(409);
    expect(db.callsFor("providers", "update")).toHaveLength(0);
  });

  it("reject stores the reason and does not touch providers", async () => {
    const h = admin();
    db.queue("provider_change_requests", { data: { id: CR1, status: "pending" } }, { data: { id: CR1, status: "rejected", decided_at: "t" } });
    const res = await api().put(`${base}/${CR1}/reject`).set("Authorization", h).send({ reason: "Need documents" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("rejected");
    expect(db.callsFor("provider_change_requests", "update")[0].payload).toMatchObject({ status: "rejected", admin_notes: "Need documents" });
    expect(db.callsFor("providers", "update")).toHaveLength(0);
  });

  it("reject 409 when not pending", async () => {
    const h = admin();
    db.queue("provider_change_requests", { data: { id: CR1, status: "rejected" } });
    expect((await api().put(`${base}/${CR1}/reject`).set("Authorization", h).send({})).status).toBe(409);
  });
});
