import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, sendEmailMock } from "./helpers/fakeSupabase";

const valid = {
  orgName: "Smile Group", contactName: "Sam Lee", contactRole: "COO", email: "sam@smile.com",
  phone: "+14155550123", locationCount: 12, associateCount: "20-50", specialtyFocus: "Implants",
  trainingGoal: "Upskill our associates on implants", timeline: "Q1", budget: "$50k", preferredDestination: "Istanbul", agreeTerms: true,
};

describe("POST /dso-consultations", () => {
  it("creates a consultation (201), coerces locationCount, notifies admin", async () => {
    db.queue("dso_consultations", { data: { id: "c1" } });
    const res = await api().post("/dso-consultations").send({ ...valid, locationCount: "12", country: "US", state: "CA" });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "c1" });
    const ins = db.callsFor("dso_consultations", "insert")[0].payload;
    expect(ins.location_count).toBe(12);
    expect(ins.terms_version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Date.parse(ins.terms_accepted_at)).not.toBeNaN();
    expect(ins.additional_notes).toBe("Location: CA, US");
    expect(sendEmailMock).toHaveBeenCalledTimes(1);
  });

  it("500 when insert fails", async () => {
    db.queue("dso_consultations", { error: { message: "x" } });
    expect((await api().post("/dso-consultations").send(valid)).status).toBe(500);
  });

  it.each([
    ["terms not accepted", { agreeTerms: false }],
    ["terms missing", { agreeTerms: undefined }],
    ["phone", { phone: "abc" }],
    ["contact name digits", { contactName: "Sam 3" }],
    ["email", { email: "sam@" }],
    ["zero locations", { locationCount: 0 }],
    ["fractional locations", { locationCount: 1.5 }],
    ["too many locations", { locationCount: 10001 }],
    ["short goal", { trainingGoal: "short" }],
    ["missing org", { orgName: "" }],
  ])("rejects invalid %s with 400", async (_l, patch) => {
    const res = await api().post("/dso-consultations").send({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(db.callsFor("dso_consultations", "insert")).toHaveLength(0);
  });
});
