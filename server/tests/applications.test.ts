import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, sendEmailMock } from "./helpers/fakeSupabase";

const valid = {
  firstName: "Jane", lastName: "Doe", email: "Jane@Example.com", phone: "+201001234567",
  country: "Egypt", type: "Dentist", experience: "5-10 years", procedureInterest: "Implants",
  caseDescription: "Full arch rehabilitation cases", destination: "Istanbul",
  dateStart: "2026-09-01", dateEnd: "2026-09-10", funded: "Self-funded", budget: 5000, currency: "USD", agreeTerms: true,
};

describe("POST /applications", () => {
  it("creates an application (201) and emails applicant + admin", async () => {
    db.queue("applications", { data: { id: "app-1" } });
    const res = await api().post("/applications").send(valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "app-1", status: "pending_review" });
    const ins = db.callsFor("applications", "insert")[0].payload;
    expect(ins.email).toBe("jane@example.com");
    expect(ins.funded).toBe("self_funded");
    expect(ins.status).toBe("pending_review");
    expect(ins.terms_version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Date.parse(ins.terms_accepted_at)).not.toBeNaN();
    expect(sendEmailMock).toHaveBeenCalledTimes(2);
  });

  it("returns 500 when the insert fails", async () => {
    db.queue("applications", { error: { message: "boom" } });
    const res = await api().post("/applications").send(valid);
    expect(res.status).toBe(500);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  it.each([
    ["terms not accepted", { agreeTerms: false }],
    ["terms missing", { agreeTerms: undefined }],
    ["phone", { phone: "12" }],
    ["phone letters", { phone: "call-me-maybe" }],
    ["first name digits", { firstName: "J4ne" }],
    ["last name empty", { lastName: "" }],
    ["email", { email: "not-an-email" }],
    ["type", { type: "Clinic" }],
    ["funded", { funded: "Gift" }],
    ["short description", { caseDescription: "short" }],
    ["negative budget", { budget: -5 }],
    ["huge budget", { budget: 2_000_000 }],
  ])("rejects invalid %s with 400", async (_l, patch) => {
    const res = await api().post("/applications").send({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(db.callsFor("applications", "insert")).toHaveLength(0);
  });

  it("requires YYYY-MM-DD dates and end >= start", async () => {
    for (const patch of [{ dateStart: "01/09/2026" }, { dateEnd: "2026-9-10" }, { dateStart: "2026-02-31x" }]) {
      expect((await api().post("/applications").send({ ...valid, ...patch })).status).toBe(400);
    }
    const res = await api().post("/applications").send({ ...valid, dateStart: "2026-09-10", dateEnd: "2026-09-01" });
    expect(res.status).toBe(400);
    expect(res.body.details.dateEnd).toBeDefined();
  });

  it("rejects an unsupported currency and defaults to USD when omitted", async () => {
    expect((await api().post("/applications").send({ ...valid, currency: "XYZ" })).status).toBe(400);
    const { currency, ...noCur } = valid;
    db.queue("applications", { data: { id: "a" } });
    expect((await api().post("/applications").send(noCur)).status).toBe(201);
    expect(db.callsFor("applications", "insert")[0].payload.currency).toBe("USD");
  });

  it("requires organisation details for DSO applicants", async () => {
    const res = await api().post("/applications").send({ ...valid, type: "DSO" });
    expect(res.status).toBe(400);
    expect(res.body.details.dsoName).toBeDefined();
    expect(res.body.details.associateCount).toBeDefined();
  });

  it("validates repCode format (body and ?ref= query)", async () => {
    expect((await api().post("/applications").send({ ...valid, repCode: "bad code!" })).status).toBe(400);
    expect((await api().post("/applications").query({ ref: "x".repeat(21) }).send(valid)).status).toBe(400);
  });

  it("resolves a rep from ?ref=, upper-cases it and increments leads", async () => {
    db.queue("reps", { data: { id: "rep-1" } });
    db.queue("applications", { data: { id: "app-2" } });
    const res = await api().post("/applications").query({ ref: "ab-12" }).send(valid);
    expect(res.status).toBe(201);
    expect(db.callsFor("reps")[0].filters).toContainEqual(["eq", ["code", "AB-12"]]);
    const ins = db.callsFor("applications", "insert")[0].payload;
    expect(ins).toMatchObject({ rep_id: "rep-1", rep_code: "AB-12" });
    expect(db.calls.some(c => c.table === "rpc:increment_rep_leads")).toBe(true);
  });

  it("attaches the signed-in user id when a valid bearer token is sent", async () => {
    const h = db.loginAs("t", "dentist", "user-9");
    db.queue("applications", { data: { id: "a" } });
    await api().post("/applications").set("Authorization", h).send(valid);
    expect(db.callsFor("applications", "insert")[0].payload.user_id).toBe("user-9");
  });

  it("strips script tags from free text via the sanitizer", async () => {
    db.queue("applications", { data: { id: "a" } });
    await api().post("/applications").send({ ...valid, caseDescription: "<script>alert(1)</script>Long enough text" });
    expect(db.callsFor("applications", "insert")[0].payload.case_description).not.toContain("<script>");
  });
});

describe("GET /applications/me", () => {
  it("is dentist-only", async () => {
    expect((await api().get("/applications/me")).status).toBe(401);
    const h = db.loginAs("o", "dso");
    expect((await api().get("/applications/me").set("Authorization", h)).status).toBe(403);
  });

  it("404 when none, 200 when found", async () => {
    const h = db.loginAs("d", "dentist");
    expect((await api().get("/applications/me").set("Authorization", h)).status).toBe(404);
    db.queue("applications", { data: { id: "a", status: "pending_review" } });
    const res = await api().get("/applications/me").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe("a");
  });
});
