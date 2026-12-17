import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const P1 = "11111111-1111-4111-8111-111111111111";
const PR1 = "77777777-7777-4777-8777-777777777777";
const url = `/provider/proposals/${PR1}`;
const body = { pricing: 1800, currency: "USD", proposed_dates: "5-9 Nov", terms: "30% deposit", notes: "hi" };
const provider = () => db.loginAs("prov", "provider", "prov-user");

describe("PUT /provider/proposals/:id", () => {
  it("401 without a token and 403 for non-providers", async () => {
    expect((await api().put(url).send(body)).status).toBe(401);
    expect((await api().put(url).set("Authorization", db.loginAs("d", "dentist")).send(body)).status).toBe(403);
  });

  it("400 on validation failure", async () => {
    const h = provider();
    for (const bad of [{ ...body, pricing: 0 }, { ...body, terms: "" }, { ...body, proposed_dates: " " }, { ...body, notes: "x".repeat(2001) }]) {
      expect((await api().put(url).set("Authorization", h).send(bad)).status).toBe(400);
    }
    expect(db.callsFor("proposals", "update")).toHaveLength(0);
  });

  it("404 when the proposal is not this provider's", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("proposals", { data: null });
    expect((await api().put(url).set("Authorization", h).send(body)).status).toBe(404);
    expect(db.callsFor("proposals", "update")).toHaveLength(0);
  });

  it("scopes the lookup to the owning provider", async () => {
    const h = provider();
    db.queue("providers", { data: { id: P1 } });
    db.queue("proposals", { data: null });
    await api().put(url).set("Authorization", h).send(body);
    expect(db.callsFor("proposals", "select")[0].filters).toContainEqual(["eq", ["provider_id", P1]]);
  });

  it("409 NOT_EDITABLE unless pending_admin_review", async () => {
    for (const status of ["sent_to_applicant", "accepted", "rejected_by_admin", "withdrawn"]) {
      const h = provider();
      db.queue("providers", { data: { id: P1 } });
      db.queue("proposals", { data: { id: PR1, status } });
      const res = await api().put(url).set("Authorization", h).send(body);
      expect(res.status).toBe(409);
      expect(res.body.code).toBe("NOT_EDITABLE");
    }
    expect(db.callsFor("proposals", "update")).toHaveLength(0);
  });

  it("updates the proposal fields and returns it", async () => {
    const h = provider();
    const row = { id: PR1, provider_id: P1, pricing: 1800, currency: "USD", proposed_dates: "5-9 Nov", terms: "30% deposit", notes: "hi", status: "pending_admin_review" };
    db.queue("providers", { data: { id: P1 } });
    db.queue("proposals", { data: { id: PR1, status: "pending_admin_review" } }, { data: row });
    const res = await api().put(url).set("Authorization", h).send(body);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: PR1, pricing: 1800, status: "pending_admin_review" });
    const upd = db.callsFor("proposals", "update")[0];
    expect(upd.payload).toMatchObject({ pricing: 1800, currency: "USD", proposed_dates: "5-9 Nov", terms: "30% deposit", notes: "hi" });
    expect(upd.payload.updated_at).toBeTruthy();
    expect(upd.payload.status).toBeUndefined();
    expect(upd.filters).toContainEqual(["eq", ["provider_id", P1]]);
    expect(db.callsFor("provider_projects", "update")[0].payload).toMatchObject({ value: 1800 });
  });
});
