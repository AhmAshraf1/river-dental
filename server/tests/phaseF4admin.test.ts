import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const DEST = "33333333-3333-4333-8333-333333333333";

const admin = () => db.loginAs("adm", "admin", "admin-id");
const dentist = () => db.loginAs("den", "dentist");

describe("role guards", () => {
  const cases: [string, string][] = [
    ["get", "/admin/destinations"],
    ["post", "/admin/destinations"],
    ["put", `/admin/destinations/${DEST}`],
    ["get", "/admin/funnel"],
    ["put", "/admin/leads/bulk-status"],
  ];
  it.each(cases)("%s %s is 403 for a dentist and 401 without a token", async (method, path) => {
    expect((await (api() as any)[method](path).set("Authorization", dentist()).send({})).status).toBe(403);
    expect((await (api() as any)[method](path).send({})).status).toBe(401);
    expect(db.callsFor("destinations")).toHaveLength(0);
    expect(db.callsFor("applications")).toHaveLength(0);
  });
});

describe("/admin/destinations", () => {
  it("lists all destinations", async () => {
    db.queue("destinations", { data: [{ id: DEST, country: "Egypt", city: "Cairo", is_active: false }] });
    const res = await api().get("/admin/destinations").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ city: "Cairo", is_active: false });
    expect(db.callsFor("destinations")[0].filters.some(f => f[0] === "eq" && f[1][0] === "is_active")).toBe(false);
  });

  it("validates the create body", async () => {
    const h = admin();
    for (const body of [{}, { country: "Egypt" }, { country: "", city: "Cairo" }, { country: "E", city: "C", image_url: "not-a-url" }, { country: "E", city: "C", is_active: "yes" }]) {
      expect((await api().post("/admin/destinations").set("Authorization", h).send(body)).status).toBe(400);
    }
    expect(db.callsFor("destinations", "insert")).toHaveLength(0);
  });

  it("rejects non-http(s) image URLs", async () => {
    const h = admin();
    for (const image_url of ["javascript:alert(1)", "data:image/png;base64,AAAA", "ftp://x/y.png"]) {
      expect((await api().post("/admin/destinations").set("Authorization", h).send({ country: "E", city: "C", image_url })).status).toBe(400);
    }
    expect(db.callsFor("destinations", "insert")).toHaveLength(0);
  });

  it("creates a destination, trimming and nulling blanks", async () => {
    db.queue("destinations", { data: { id: DEST, country: "Egypt", city: "Cairo" } });
    const res = await api().post("/admin/destinations").set("Authorization", admin())
      .send({ country: " Egypt ", city: "Cairo", flag: "", image_url: "", is_active: true });
    expect(res.status).toBe(201);
    expect(db.callsFor("destinations", "insert")[0].payload).toEqual({ country: "Egypt", city: "Cairo", flag: null, image_url: null, is_active: true });
  });

  it("PUT validates id and body, 404s unknown, toggles is_active", async () => {
    const h = admin();
    expect((await api().put("/admin/destinations/nope").set("Authorization", h).send({ city: "X" })).status).toBe(400);
    expect((await api().put(`/admin/destinations/${DEST}`).set("Authorization", h).send({})).status).toBe(400);
    expect((await api().put(`/admin/destinations/${DEST}`).set("Authorization", h).send({ city: "" })).status).toBe(400);
    db.queue("destinations", { data: null });
    expect((await api().put(`/admin/destinations/${DEST}`).set("Authorization", h).send({ city: "X" })).status).toBe(404);

    db.queue("destinations", { data: { id: DEST } }, { data: { id: DEST, is_active: false } });
    const res = await api().put(`/admin/destinations/${DEST}`).set("Authorization", h).send({ is_active: false });
    expect(res.status).toBe(200);
    expect(db.callsFor("destinations", "update")[0].payload).toEqual({ is_active: false });
  });
});

describe("/admin/funnel", () => {
  it("returns the four counts and applies the range", async () => {
    db.queue("applications", { count: 10 }, { count: 6 });
    db.queue("bookings", { count: 4 }, { count: 2 });
    const res = await api().get("/admin/funnel?from=2026-01-01&to=2026-03-31").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ leads: 10, approved: 6, booked: 4, completed: 2 });
    const apps = db.callsFor("applications");
    expect(apps[0].filters).toContainEqual(["gte", ["applied_at", "2026-01-01T00:00:00Z"]]);
    expect(apps[0].filters).toContainEqual(["lte", ["applied_at", "2026-03-31T23:59:59.999Z"]]);
    expect(apps[1].filters).toContainEqual(["eq", ["status", "approved"]]);
    expect(db.callsFor("bookings")[1].filters).toContainEqual(["eq", ["status", "completed"]]);
  });

  it("defaults missing counts to 0 and rejects bad dates", async () => {
    const h = admin();
    const res = await api().get("/admin/funnel").set("Authorization", h);
    expect(res.body).toEqual({ leads: 0, approved: 0, booked: 0, completed: 0 });
    expect((await api().get("/admin/funnel?from=yesterday").set("Authorization", h)).status).toBe(400);
    expect((await api().get("/admin/funnel?from=2026-05-01&to=2026-01-01").set("Authorization", h)).status).toBe(400);
  });
});

describe("/admin/stats and /admin/monthly-stats date params", () => {
  it("stats without params has no date filters (defaults unchanged)", async () => {
    db.queue("applications", { count: 7 });
    db.queue("bookings", { count: 3 }, { data: [{ total_price: 100 }, { total_price: 50 }] });
    const res = await api().get("/admin/stats").set("Authorization", admin());
    expect(res.body).toEqual({ totalLeads: 7, activeBookings: 3, pendingRefunds: 0, totalRevenue: 150 });
    for (const c of [...db.callsFor("applications"), ...db.callsFor("bookings")]) {
      expect(c.filters.some(f => f[0] === "gte" || f[0] === "lte")).toBe(false);
    }
  });

  it("stats with from/to filters applications and bookings; invalid -> 400", async () => {
    const h = admin();
    const res = await api().get("/admin/stats?from=2026-02-01&to=2026-02-28").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(db.callsFor("applications")[0].filters).toContainEqual(["gte", ["applied_at", "2026-02-01T00:00:00Z"]]);
    expect(db.callsFor("bookings")[0].filters).toContainEqual(["lte", ["created_at", "2026-02-28T23:59:59.999Z"]]);
    expect((await api().get("/admin/stats?to=2026-2-1").set("Authorization", h)).status).toBe(400);
  });

  it("monthly-stats defaults to 6 buckets and spans the range when given", async () => {
    const h = admin();
    expect((await api().get("/admin/monthly-stats").set("Authorization", h)).body).toHaveLength(6);
    const res = await api().get("/admin/monthly-stats?from=2026-01-15&to=2026-04-10").set("Authorization", h);
    expect(res.body).toHaveLength(4);
    expect((await api().get("/admin/monthly-stats?from=2000-01-01&to=2026-04-10").set("Authorization", h)).body).toHaveLength(24);
    expect((await api().get("/admin/monthly-stats?from=bad").set("Authorization", h)).status).toBe(400);
  });
});

describe("PUT /admin/leads/bulk-status", () => {
  const put = (body: any) => api().put("/admin/leads/bulk-status").set("Authorization", admin()).send(body);

  it("rejects approved with USE_SINGLE_APPROVE", async () => {
    const res = await put({ ids: [A], status: "approved" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("USE_SINGLE_APPROVE");
    expect(db.callsFor("applications")).toHaveLength(0);
  });

  it("validates ids and status", async () => {
    for (const body of [
      {}, { ids: [], status: "declined" }, { ids: ["x"], status: "declined" }, { ids: [A], status: "bogus" }, { ids: [A] },
      { ids: Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`), status: "declined" },
    ]) {
      expect((await put(body)).status).toBe(400);
    }
    expect(db.callsFor("applications")).toHaveLength(0);
  });

  it("updates with a single .in call and returns the count", async () => {
    db.queue("applications", { data: [{ id: A }, { id: B }] });
    const res = await put({ ids: [A, B, A], status: "declined" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ updated: 2, skipped: 0 });
    const calls = db.callsFor("applications", "update");
    expect(calls).toHaveLength(1);
    expect(calls[0].payload).toMatchObject({ status: "declined" });
    expect(calls[0].filters).toContainEqual(["in", ["id", [A, B]]]);
    expect(calls[0].filters).toContainEqual(["neq", ["status", "approved"]]);
    expect(db.callsFor("bookings")).toHaveLength(0);
  });

  it("reports approved leads it skipped", async () => {
    db.queue("applications", { data: [{ id: A }] });
    const res = await put({ ids: [A, B], status: "waitlisted" });
    expect(res.body).toEqual({ updated: 1, skipped: 1 });
  });
});
