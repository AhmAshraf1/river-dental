import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, sendEmailMock } from "./helpers/fakeSupabase";

const UUID = "123e4567-e89b-12d3-a456-426614174000";

const validApp = {
  legalName: "Acme Dental LLC", providerType: "Training Center", street: "1 Main St", city: "Cairo",
  country: "Egypt", crNumber: "CR-1", chairs: 4, specialties: ["Implants"], quoteTime: "24h",
  agreeTerms: true, email: "Info@Acme.com", phone: "+201001234567",
};

describe("POST /provider-applications", () => {
  it("submits an application (201) with a reference and two emails", async () => {
    db.queue("provider_applications", { data: null }, { data: { id: UUID } });
    const res = await api().post("/provider-applications").send(validApp);
    expect(res.status).toBe(201);
    expect(res.body.reference).toBe("RDP-123E45");
    expect(db.callsFor("provider_applications", "insert")[0].payload.email).toBe("info@acme.com");
    expect(sendEmailMock).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["missing legal name", { legalName: "" }],
    ["unknown type", { providerType: "Other" }],
    ["terms not accepted", { agreeTerms: false }],
    ["no specialties", { specialties: [] }],
    ["bad quote time", { quoteTime: "1h" }],
    ["zero chairs", { chairs: 0 }],
    ["bad phone", { phone: "x" }],
    ["bad website", { website: "ftp://x" }],
  ])("rejects %s", async (_l, patch) => {
    const res = await api().post("/provider-applications").send({ ...validApp, ...patch });
    expect(res.status).toBe(400);
  });

  it("rejects path-traversal / foreign storage references", async () => {
    for (const patch of [{ mediaPaths: ["../etc/passwd"] }, { agreementPath: "other/bucket/file.pdf" }]) {
      const res = await api().post("/provider-applications").send({ ...validApp, ...patch });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Invalid uploaded file reference");
    }
  });

  it("409 for a duplicate in-flight application", async () => {
    db.queue("provider_applications", { data: { id: "old" } });
    expect((await api().post("/provider-applications").send(validApp)).status).toBe(409);
  });
});

describe("POST /provider-applications/upload-url", () => {
  const file = (o: any = {}) => ({ kind: "photo", name: "a b.jpg", type: "image/jpeg", size: 1000, ...o });

  it("returns signed upload targets", async () => {
    const res = await api().post("/provider-applications/upload-url").send({ files: [file(), file({ kind: "agreement", type: "application/pdf" })] });
    expect(res.status).toBe(200);
    expect(res.body.uploads).toHaveLength(2);
    expect(res.body.batchId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("rejects oversize, wrong type, too many agreements and empty lists", async () => {
    const post = (files: any) => api().post("/provider-applications/upload-url").send({ files });
    expect((await post([file({ size: 6 * 1024 * 1024 })])).status).toBe(400);
    expect((await post([file({ type: "application/pdf" })])).status).toBe(400);
    expect((await post([file({ kind: "agreement", type: "image/gif" })])).status).toBe(400);
    expect((await post([file({ kind: "agreement", type: "application/pdf" }), file({ kind: "agreement", type: "application/pdf" })])).status).toBe(400);
    expect((await post([])).status).toBe(400);
  });
});

describe("PUT /admin/provider-applications/:id/status", () => {
  const url = `/admin/provider-applications/${UUID}/status`;

  it("requires authentication", async () => {
    expect((await api().put(url).send({ status: "approved" })).status).toBe(401);
  });

  it.each(["dentist", "dso", "provider"])("forbids %s (403)", async (role) => {
    const h = db.loginAs("t", role);
    const res = await api().put(url).set("Authorization", h).send({ status: "approved" });
    expect(res.status).toBe(403);
    expect(db.callsFor("provider_applications", "update")).toHaveLength(0);
  });

  it("rejects an invalid status for admins", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().put(url).set("Authorization", h).send({ status: "maybe" })).status).toBe(400);
  });

  it("404 for an unknown application", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().put(url).set("Authorization", h).send({ status: "approved" })).status).toBe(404);
  });

  it("approves: creates the provider record, updates status, emails the applicant", async () => {
    const h = db.loginAs("a", "admin");
    db.queue("provider_applications",
      { data: { id: UUID, status: "pending_review", email: "info@acme.com", legal_name: "Acme", provider_type: "Training Center", specialties: ["Implants"], country: "Egypt" } },
      { data: { id: UUID, status: "approved" } });
    db.queue("providers", { data: { id: "prov-1" } });
    const res = await api().put(url).set("Authorization", h).send({ status: "approved" });
    expect(res.status).toBe(200);
    expect(db.callsFor("providers", "insert")[0].payload).toMatchObject({ type: "institution", name: "Acme" });
    expect(db.callsFor("provider_applications", "update")[0].payload).toMatchObject({ status: "approved", provider_id: "prov-1" });
    expect(sendEmailMock).toHaveBeenCalledOnce();
  });

  it("declines without creating a provider", async () => {
    const h = db.loginAs("a", "admin");
    db.queue("provider_applications", { data: { id: UUID, status: "pending_review", email: "e@x.com", legal_name: "A" } }, { data: { id: UUID } });
    const res = await api().put(url).set("Authorization", h).send({ status: "declined", admin_notes: "No" });
    expect(res.status).toBe(200);
    expect(db.callsFor("providers", "insert")).toHaveLength(0);
  });

  it("409 when approving an already-approved application", async () => {
    const h = db.loginAs("a", "admin");
    db.queue("provider_applications", { data: { id: UUID, status: "approved" } });
    expect((await api().put(url).set("Authorization", h).send({ status: "approved" })).status).toBe(409);
  });
});

describe("GET /admin/provider-applications", () => {
  it("is admin-only", async () => {
    const h = db.loginAs("d", "dentist");
    expect((await api().get("/admin/provider-applications").set("Authorization", h)).status).toBe(403);
    const a = db.loginAs("a", "admin");
    db.queue("provider_applications", { data: [{ id: "1" }] });
    const res = await api().get("/admin/provider-applications").set("Authorization", a);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: "1" }]);
  });
});

describe("/provider routes", () => {
  const proposal = { pricing: 1500, currency: "USD", proposed_dates: "1-10 Oct", terms: "50% upfront" };
  const url = "/provider/requests/req-1/proposals";

  it("rejects non-provider roles (dentist and admin)", async () => {
    for (const role of ["dentist", "admin"]) {
      const h = db.loginAs(role, role);
      expect((await api().get("/provider/me").set("Authorization", h)).status).toBe(403);
    }
  });

  it("validates proposal limits before touching the DB", async () => {
    const h = db.loginAs("p", "provider");
    const post = (b: any) => api().post(url).set("Authorization", h).send(b);
    expect((await post({ ...proposal, pricing: 0 })).status).toBe(400);
    expect((await post({ ...proposal, pricing: -1 })).status).toBe(400);
    expect((await post({ ...proposal, pricing: 1_000_001 })).status).toBe(400);
    expect((await post({ ...proposal, pricing: "100" })).status).toBe(400);
    expect((await post({ ...proposal, proposed_dates: "" })).status).toBe(400);
    expect((await post({ ...proposal, terms: "t".repeat(2001) })).status).toBe(400);
    expect((await post({ ...proposal, notes: "n".repeat(2001) })).status).toBe(400);
    expect((await post({ ...proposal, currency: "TOOLONGCURRENCY" })).status).toBe(400);
    expect(db.callsFor("proposals", "insert")).toHaveLength(0);
  });

  it("404 when the user has no provider profile", async () => {
    const h = db.loginAs("p", "provider");
    expect((await api().post(url).set("Authorization", h).send(proposal)).status).toBe(404);
  });

  it("409 when the request is no longer routed", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov-1" } });
    db.queue("provider_requests", { data: { id: "req-1", status: "proposal_submitted", application_id: "a" } });
    expect((await api().post(url).set("Authorization", h).send(proposal)).status).toBe(409);
  });

  it("submits a proposal: creates proposal + project and moves the request on", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov-1" } });
    db.queue("provider_requests", { data: { id: "req-1", status: "routed", application_id: "a" } });
    db.queue("applications", { data: { user_id: "app-user" } });
    db.queue("proposals", { data: { id: "prop-1", status: "pending_admin_review" } });
    const res = await api().post(url).set("Authorization", h).send(proposal);
    expect(res.status).toBe(201);
    expect(db.callsFor("proposals", "insert")[0].payload).toMatchObject({ provider_id: "prov-1", status: "pending_admin_review" });
    expect(db.callsFor("provider_projects", "insert")[0].payload).toMatchObject({ proposal_id: "prop-1", status: "awaiting_admin", value: 1500 });
    expect(db.callsFor("provider_requests", "update")[0].payload.status).toBe("proposal_submitted");
  });

  it("withdraw is only allowed while pending admin review", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov-1" } }, { data: { id: "prov-1" } });
    db.queue("proposals", { data: { id: "pr", status: "sent_to_applicant", request_id: "r" } });
    expect((await api().post("/provider/proposals/pr/withdraw").set("Authorization", h)).status).toBe(409);
    db.queue("proposals", { data: { id: "pr", status: "pending_admin_review", request_id: "r" } });
    const res = await api().post("/provider/proposals/pr/withdraw").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("withdrawn");
  });

  it("masks applicant identity until the proposal is approved", async () => {
    const h = db.loginAs("p", "provider");
    db.queue("providers", { data: { id: "prov-1" } });
    db.queue("provider_requests", { data: [{ id: "r1", status: "routed", applications: { first_name: "Jane", last_name: "Doe", email: "j@x.com" } }] });
    const res = await api().get("/provider/requests").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body[0].applicantName).toBe("Applicant (pending match)");
    expect(res.body[0].applicantEmail).toBeNull();
  });
});
