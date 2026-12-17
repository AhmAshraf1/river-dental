import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const BOOKING = "123e4567-e89b-12d3-a456-426614174000";
const valid = { booking_id: BOOKING, actual_cases: 3, case_types: ["Implant"], reported_by: "Dr. X" };
const booking = (status = "booked") => ({ id: BOOKING, user_id: "u", status, program_title: "P", destination: "D", instructor: null, minimum_cases: 2, expected_cases: 0 });

describe("POST /case-logs", () => {
  it("401 without a token; 403 for non-admins", async () => {
    expect((await api().post("/case-logs").send(valid)).status).toBe(401);
    for (const role of ["dentist", "dso", "provider"]) {
      const h = db.loginAs(role, role);
      expect((await api().post("/case-logs").set("Authorization", h).send(valid)).status).toBe(403);
    }
    expect(db.callsFor("case_logs", "insert")).toHaveLength(0);
  });

  it.each([
    ["non-uuid booking", { booking_id: "abc" }],
    ["negative cases", { actual_cases: -1 }],
    ["501 cases", { actual_cases: 501 }],
    ["fractional cases", { actual_cases: 1.5 }],
    ["empty case types", { case_types: [] }],
    ["21 case types", { case_types: Array.from({ length: 21 }, (_, i) => `t${i}`) }],
    ["blank reporter", { reported_by: "  " }],
    ["notes too long", { notes: "n".repeat(2001) }],
    ["unknown field (strict)", { extra: 1 }],
  ])("rejects %s with 400", async (_l, patch) => {
    const h = db.loginAs("a", "admin");
    const res = await api().post("/case-logs").set("Authorization", h).send({ ...valid, ...patch });
    expect(res.status).toBe(400);
  });

  it("accepts the bounds 0 and 500", async () => {
    const h = db.loginAs("a", "admin");
    for (const n of [0, 500]) {
      db.queue("bookings", { data: booking() });
      db.queue("case_logs", { data: null }, { data: { id: "cl" } });
      expect((await api().post("/case-logs").set("Authorization", h).send({ ...valid, actual_cases: n })).status).toBe(201);
    }
  });

  it("404 for an unknown booking", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().post("/case-logs").set("Authorization", h).send(valid)).status).toBe(404);
  });

  it.each(["pending", "cancelled", "refunded"])("409 when booking status is %s", async (status) => {
    const h = db.loginAs("a", "admin");
    db.queue("bookings", { data: booking(status) });
    expect((await api().post("/case-logs").set("Authorization", h).send(valid)).status).toBe(409);
  });

  it.each(["booked", "active", "completed"])("accepts booking status %s", async (status) => {
    const h = db.loginAs("a", "admin");
    db.queue("bookings", { data: booking(status) });
    db.queue("case_logs", { data: null }, { data: { id: "cl" } });
    const res = await api().post("/case-logs").set("Authorization", h).send(valid);
    expect(res.status).toBe(201);
    const ins = db.callsFor("case_logs", "insert")[0].payload;
    expect(ins).toMatchObject({ status: "instructor_submitted", instructor: "Dr. X", expected_cases: 2, refund_flag: false });
    expect(ins.notes).toContain("Reported by: Dr. X");
  });

  it("409 when a log already exists", async () => {
    const h = db.loginAs("a", "admin");
    db.queue("bookings", { data: booking() });
    db.queue("case_logs", { data: { id: "existing" } });
    expect((await api().post("/case-logs").set("Authorization", h).send(valid)).status).toBe(409);
    expect(db.callsFor("case_logs", "insert")).toHaveLength(0);
  });
});

describe("GET /case-logs", () => {
  it("403 for non-admins, 400 for invalid status filter, 200 shaped for admin", async () => {
    expect((await api().get("/case-logs").set("Authorization", db.loginAs("d", "dentist"))).status).toBe(403);
    const h = db.loginAs("a", "admin");
    expect((await api().get("/case-logs?status=bogus").set("Authorization", h)).status).toBe(400);
    db.queue("case_logs", { data: [{ id: "1", users: { first_name: "A", last_name: "B" }, actual_cases: 2, status: "instructor_submitted" }] });
    const res = await api().get("/case-logs?status=instructor_submitted").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({ id: "1", dentist: "A B", actualCases: 2 });
  });
});

describe("PUT /case-logs/:id/confirm and /flag", () => {
  it("both are admin-only", async () => {
    const h = db.loginAs("d", "dentist");
    expect((await api().put("/case-logs/1/confirm").set("Authorization", h)).status).toBe(403);
    expect((await api().put("/case-logs/1/flag").set("Authorization", h).send({})).status).toBe(403);
    const p = db.loginAs("p", "provider");
    expect((await api().put("/case-logs/1/confirm").set("Authorization", p)).status).toBe(403);
  });

  it("confirm: 404, 409 if already confirmed, 200 otherwise", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().put("/case-logs/1/confirm").set("Authorization", h)).status).toBe(404);
    db.queue("case_logs", { data: { id: "1", status: "admin_confirmed" } });
    expect((await api().put("/case-logs/1/confirm").set("Authorization", h)).status).toBe(409);
    db.queue("case_logs", { data: { id: "1", status: "instructor_submitted", booking_id: "b" } }, { data: { id: "1", status: "admin_confirmed" } });
    const res = await api().put("/case-logs/1/confirm").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(db.callsFor("case_logs", "update")[0].payload.status).toBe("admin_confirmed");
  });

  it("flag: 404, 409 if already flagged, creates refund and holds commissions", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().put("/case-logs/1/flag").set("Authorization", h).send({})).status).toBe(404);
    db.queue("case_logs", { data: { id: "1", status: "refund_flagged" } });
    expect((await api().put("/case-logs/1/flag").set("Authorization", h).send({})).status).toBe(409);

    db.queue("case_logs",
      { data: { id: "1", status: "admin_confirmed", booking_id: "b", user_id: "u", bookings: { total_price: 900 } } },
      { data: { id: "1", status: "refund_flagged" } });
    db.queue("users", { data: { first_name: "A", last_name: "B" } });
    db.queue("refunds", { data: { id: "r1" } });
    const res = await api().put("/case-logs/1/flag").set("Authorization", h).send({ notes: "low" });
    expect(res.status).toBe(200);
    expect(db.callsFor("refunds", "insert")[0].payload).toMatchObject({ paid_amount: 900, status: "decision_pending", dentist_name: "A B" });
    expect(db.callsFor("commissions", "update")[0].payload.status).toBe("held_refund_review");
  });
});
