import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const me = () => db.loginAs("acct", "dentist", "u-acct");
const row = { id: "u-acct", role: "dentist", first_name: "Sara", last_name: "Nile", email: "s@x.com", phone: "+201001112222", country: "Egypt" };

describe("PUT /auth/me", () => {
  it("401 without a token", async () => {
    expect((await api().put("/auth/me").send({ firstName: "A" })).status).toBe(401);
    expect(db.callsFor("users", "update")).toHaveLength(0);
  });

  it("rejects an empty body", async () => {
    const res = await api().put("/auth/me").set("Authorization", me()).send({});
    expect(res.status).toBe(400);
    expect(db.callsFor("users", "update")).toHaveLength(0);
  });

  it.each([
    [{ firstName: "" }],
    [{ firstName: "R2D2" }],
    [{ lastName: "x".repeat(61) }],
    [{ phone: "abc" }],
    [{ phone: "" }],
    [{ country: "  " }],
  ])("rejects invalid %j", async (body) => {
    const res = await api().put("/auth/me").set("Authorization", me()).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Validation failed");
    expect(db.callsFor("users", "update")).toHaveLength(0);
  });

  it("updates only the caller's row and only given fields", async () => {
    const h = me();
    db.queue("users", { data: { ...row, first_name: "Sarah" } });
    const res = await api().put("/auth/me").set("Authorization", h).send({ firstName: "  Sarah ", role: "admin", email: "evil@x.com" });
    expect(res.status).toBe(200);
    const [call] = db.callsFor("users", "update");
    expect(call.filters).toContainEqual(["eq", ["id", "u-acct"]]);
    expect(call.payload).toEqual({ first_name: "Sarah", updated_at: expect.any(String) });
  });

  it("updates all fields and returns the GET /auth/me shape", async () => {
    const h = me();
    db.queue("users", { data: { ...row, last_name: "Hassan", country: "Jordan", phone: "+962791234567" } });
    const res = await api().put("/auth/me").set("Authorization", h)
      .send({ firstName: "Sara", lastName: "Hassan", phone: "+962791234567", country: "Jordan" });
    expect(res.status).toBe(200);
    expect(db.callsFor("users", "update")[0].payload).toMatchObject({
      first_name: "Sara", last_name: "Hassan", phone: "+962791234567", country: "Jordan",
    });
    expect(res.body).toEqual({
      id: "u-acct", email: "s@x.com", role: "dentist", firstName: "Sara", lastName: "Hassan",
      phone: "+962791234567", country: "Jordan",
    });
  });

  it("404 when the row does not exist, 500 on a db error", async () => {
    const h = me();
    db.queue("users", { data: null });
    expect((await api().put("/auth/me").set("Authorization", h).send({ firstName: "A" })).status).toBe(404);
    db.queue("users", { error: { message: "boom" } });
    expect((await api().put("/auth/me").set("Authorization", h).send({ firstName: "A" })).status).toBe(500);
  });
});

describe("GET /auth/me", () => {
  it("includes phone and country", async () => {
    db.queue("users", { data: row });
    const res = await api().get("/auth/me").set("Authorization", me());
    expect(res.body).toMatchObject({ firstName: "Sara", phone: "+201001112222", country: "Egypt" });
  });
});
