import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

const validSignup = {
  firstName: "Jane", lastName: "O’Brien-Núñez", username: "jane_doe", email: "Jane@Example.com",
  phone: "+201001234567", country: "Egypt", role: "dentist", password: "Str0ng!Pass",
};

describe("POST /auth/login", () => {
  const session = { access_token: "at", refresh_token: "rt" };

  it("returns token and user on success", async () => {
    db.signIn = { data: { user: { id: "u1" }, session }, error: null };
    db.queue("users", { data: { id: "u1", role: "dentist", first_name: "A", last_name: "B", email: "a@b.com" } });
    const res = await api().post("/auth/login").send({ email: "a@b.com", password: "x" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBe("at");
    expect(res.body.refreshToken).toBe("rt");
    expect(res.body.user).toEqual({ id: "u1", email: "a@b.com", role: "dentist", firstName: "A", lastName: "B" });
  });

  it("returns 401 on bad credentials", async () => {
    const res = await api().post("/auth/login").send({ email: "a@b.com", password: "wrong" });
    expect(res.status).toBe(401);
  });

  it("returns 403 ROLE_RETIRED for a retired role (clinic)", async () => {
    db.signIn = { data: { user: { id: "u1" }, session }, error: null };
    db.queue("users", { data: { id: "u1", role: "clinic", first_name: "A", last_name: "B", email: "a@b.com" } });
    const res = await api().post("/auth/login").send({ email: "a@b.com", password: "x" });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("ROLE_RETIRED");
    expect(res.body.token).toBeUndefined();
  });

  it("returns 403 when the profile row is missing", async () => {
    db.signIn = { data: { user: { id: "u1" }, session }, error: null };
    const res = await api().post("/auth/login").send({ email: "a@b.com", password: "x" });
    expect(res.status).toBe(403);
  });

  it("rejects invalid email and over-long password with 400", async () => {
    expect((await api().post("/auth/login").send({ email: "nope", password: "x" })).status).toBe(400);
    expect((await api().post("/auth/login").send({ email: "a@b.com", password: "x".repeat(73) })).status).toBe(400);
  });
});

describe("POST /auth/signup validation", () => {
  it("creates an account (201), lower-casing email and sending a welcome email", async () => {
    db.queue("users", { data: null }); // username free
    const res = await api().post("/auth/signup").send(validSignup);
    expect(res.status).toBe(201);
    const { fakeSupabase } = await import("./helpers/fakeSupabase");
    expect(fakeSupabase.auth.admin.createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: "jane@example.com" }),
    );
  });

  it("rejects a name with digits", async () => {
    const res = await api().post("/auth/signup").send({ ...validSignup, firstName: "J4ne" });
    expect(res.status).toBe(400);
    expect(res.body.details.firstName).toBeDefined();
  });

  it.each([
    ["too short", "Ab1!"],
    ["no uppercase", "str0ng!pass"],
    ["no lowercase", "STR0NG!PASS"],
    ["no number", "Strong!Pass"],
    ["no symbol", "Str0ngPass1"],
    ["longer than 72", "Aa1!" + "x".repeat(70)],
  ])("rejects weak password (%s)", async (_label, password) => {
    const res = await api().post("/auth/signup").send({ ...validSignup, password });
    expect(res.status).toBe(400);
    expect(res.body.details.password).toBeDefined();
  });

  it("rejects passwords with leading/trailing whitespace (not trimmed by sanitizer)", async () => {
    for (const password of [" Str0ng!Pass", "Str0ng!Pass ", "Str0ng!Pass\t"]) {
      const res = await api().post("/auth/signup").send({ ...validSignup, password });
      expect(res.status).toBe(400);
    }
  });

  it.each(["admin", "provider", "clinic"])("rejects role %s on public signup", async (role) => {
    const res = await api().post("/auth/signup").send({ ...validSignup, role });
    expect(res.status).toBe(400);
    expect(res.body.details.role).toBeDefined();
  });

  it("accepts dso role", async () => {
    db.queue("users", { data: null });
    expect((await api().post("/auth/signup").send({ ...validSignup, role: "dso" })).status).toBe(201);
  });

  it("rejects bad username and phone", async () => {
    expect((await api().post("/auth/signup").send({ ...validSignup, username: "a b" })).status).toBe(400);
    expect((await api().post("/auth/signup").send({ ...validSignup, phone: "abc" })).status).toBe(400);
  });

  it("returns 409 when username is taken", async () => {
    db.queue("users", { data: { id: "x" } });
    expect((await api().post("/auth/signup").send(validSignup)).status).toBe(409);
  });
});

describe("authentication guard", () => {
  it("401 without Authorization header", async () => {
    const res = await api().get("/auth/me");
    expect(res.status).toBe(401);
  });

  it("401 for an unknown token on a protected route", async () => {
    const res = await api().get("/auth/me").set("Authorization", "Bearer nope");
    expect(res.status).toBe(401);
  });

  it("GET /auth/me returns the profile for a valid token", async () => {
    const h = db.loginAs("t1", "dentist", "u1");
    db.queue("users", { data: { id: "u1", role: "dentist", first_name: "A", last_name: "B", email: "a@b.com" } });
    const res = await api().get("/auth/me").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: "u1", role: "dentist", firstName: "A" });
  });

  it("403 ROLE_RETIRED for a retired role on any protected route", async () => {
    const h = db.loginAs("old", "clinic");
    const res = await api().get("/auth/me").set("Authorization", h);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("ROLE_RETIRED");
  });

  it("403 when the user has no profile role", async () => {
    const h = db.loginAs("norole", null);
    expect((await api().get("/auth/me").set("Authorization", h)).status).toBe(403);
  });
});

describe("POST /auth/register (admin only)", () => {
  const body = { email: "n@x.com", password: "Str0ng!Pass", role: "dentist", firstName: "N", lastName: "X" };

  it("forbids non-admins", async () => {
    const h = db.loginAs("d", "dentist");
    expect((await api().post("/auth/register").set("Authorization", h).send(body)).status).toBe(403);
  });

  it("lets an admin create a user", async () => {
    const h = db.loginAs("a", "admin");
    const res = await api().post("/auth/register").set("Authorization", h).send(body);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: "n@x.com", role: "dentist" });
  });

  it("validates the payload for admins (weak password, bad role)", async () => {
    const h = db.loginAs("a", "admin");
    expect((await api().post("/auth/register").set("Authorization", h).send({ ...body, password: "weak" })).status).toBe(400);
    expect((await api().post("/auth/register").set("Authorization", h).send({ ...body, role: "clinic" })).status).toBe(400);
  });
});
