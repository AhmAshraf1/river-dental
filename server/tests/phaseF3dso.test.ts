import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const D1 = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";
const R1 = "55555555-5555-4555-8555-555555555555";

const dso = () => db.loginAs("dso", "dso", "dso-id");
const ok = { associates: [{ name: "Ann Lee", email: "Ann@X.com" }] };

describe("/dso/associate-requests", () => {
  it("is 403 for a dentist", async () => {
    const h = db.loginAs("den", "dentist");
    expect((await api().post("/dso/associate-requests").set("Authorization", h).send(ok)).status).toBe(403);
    expect((await api().get("/dso/associate-requests").set("Authorization", h)).status).toBe(403);
    expect(db.callsFor("dso_associate_requests")).toHaveLength(0);
  });

  it("rejects invalid bodies", async () => {
    const h = dso();
    const bad = [
      { associates: [{ name: "Ann", email: "nope" }] },
      { associates: [{ name: "A", email: "a@x.com" }, { name: "B", email: "A@x.com" }] },
      { associates: Array.from({ length: 51 }, (_, i) => ({ name: "Ann", email: `a${i}@x.com` })) },
      { associates: [] },
      { associates: [{ name: "Ann", email: "a@x.com" }], note: "x".repeat(1001) },
      { cohortId: "not-a-uuid", associates: [{ name: "Ann", email: "a@x.com" }] },
    ];
    for (const b of bad) {
      expect((await api().post("/dso/associate-requests").set("Authorization", h).send(b)).status).toBe(400);
    }
    expect(db.callsFor("dso_associate_requests")).toHaveLength(0);
  });

  it("404 without a DSO profile", async () => {
    const res = await api().post("/dso/associate-requests").set("Authorization", dso()).send(ok);
    expect(res.status).toBe(404);
  });

  it("BAD_COHORT when the cohort is not this DSO's", async () => {
    db.queue("dsos", { data: { id: D1 } });
    const res = await api().post("/dso/associate-requests").set("Authorization", dso()).send({ ...ok, cohortId: C1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("BAD_COHORT");
    expect(db.callsFor("dso_associate_requests")).toHaveLength(0);
  });

  it("creates a pending row for the own DSO with lowercased email", async () => {
    db.queue("dsos", { data: { id: D1 } });
    db.queue("cohorts", { data: { id: C1 } });
    db.queue("dso_associate_requests", { data: { id: R1, cohort_id: C1, associates: [{ name: "Ann Lee", email: "ann@x.com" }], note: null, status: "pending", created_at: "t" } });
    const res = await api().post("/dso/associate-requests").set("Authorization", dso()).send({ ...ok, cohortId: C1 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: R1, status: "pending", cohortId: C1 });
    const ins = db.callsFor("dso_associate_requests", "insert");
    expect(ins).toHaveLength(1);
    expect(JSON.stringify(ins[0])).toContain("ann@x.com");
    expect(JSON.stringify(ins[0])).toContain(D1);
  });

  it("503 MIGRATION_REQUIRED when the table is missing", async () => {
    db.queue("dsos", { data: { id: D1 } });
    db.queue("dso_associate_requests", { error: { code: "PGRST205", message: "missing" } as any });
    const res = await api().post("/dso/associate-requests").set("Authorization", dso()).send(ok);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("MIGRATION_REQUIRED");
  });

  it("lists own requests with cohort titles", async () => {
    db.queue("dsos", { data: { id: D1 } });
    db.queue("dso_associate_requests", { data: [
      { id: R1, cohort_id: C1, associates: [{ name: "A", email: "a@x.com" }], note: "n", status: "rejected", admin_notes: "no", created_at: "t", decided_at: "d" },
      { id: "r2", cohort_id: null, associates: [], note: null, status: "pending", admin_notes: null, created_at: "t0", decided_at: null },
    ] });
    db.queue("cohorts", { data: [{ id: C1, program_title: "Prog" }] });
    const res = await api().get("/dso/associate-requests").set("Authorization", dso());
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toEqual({
      id: R1, cohortId: C1, cohortTitle: "Prog", associates: [{ name: "A", email: "a@x.com" }],
      note: "n", status: "rejected", adminNotes: "no", createdAt: "t", decidedAt: "d",
    });
    expect(res.body.items[1]).toMatchObject({ cohortTitle: null, decidedAt: null });
    expect(db.callsFor("cohorts")).toHaveLength(1);
  });

  it("list reports notInstalled when the table is missing", async () => {
    db.queue("dsos", { data: { id: D1 } });
    db.queue("dso_associate_requests", { error: { code: "42P01", message: "does not exist" } as any });
    const res = await api().get("/dso/associate-requests").set("Authorization", dso());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });
});
