import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, fakeSupabase } from "./helpers/fakeSupabase";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const D1 = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";
const R1 = "55555555-5555-4555-8555-555555555555";
const L1 = "66666666-6666-4666-8666-666666666666";
const M1 = "77777777-7777-4777-8777-777777777777";

const admin = () => db.loginAs("adm", "admin", "admin-id");
const dentist = () => db.loginAs("den", "dentist");

describe("role guards on the Wave 2 routers", () => {
  const cases: [string, string][] = [
    ["get", "/admin/dsos"],
    ["post", "/admin/dsos"],
    ["put", `/admin/cohorts/${C1}`],
    ["post", `/admin/cohorts/${C1}/members`],
    ["delete", `/admin/cohort-members/${M1}`],
    ["get", "/admin/associate-requests"],
    ["put", `/admin/associate-requests/${R1}/approve`],
    ["get", "/admin/users"],
    ["put", `/admin/users/${U1}/role`],
    ["post", `/admin/users/${U1}/reset-password`],
    ["get", "/admin/enquiries/dso"],
    ["put", `/admin/enquiries/contact/${R1}`],
    ["post", `/admin/leads/${L1}/booking`],
  ];
  it.each(cases)("%s %s is 403 for a dentist and 401 without a token", async (method, path) => {
    const h = dentist();
    expect((await (api() as any)[method](path).set("Authorization", h).send({})).status).toBe(403);
    expect((await (api() as any)[method](path).send({})).status).toBe(401);
    expect(db.callsFor("dsos")).toHaveLength(0);
    expect(db.callsFor("cohort_members")).toHaveLength(0);
  });
});

describe("/admin/dsos", () => {
  it("lists DSOs with owner email and cohort count", async () => {
    db.queue("dsos", { data: [
      { id: D1, owner_id: U1, name: "Acme", contact_name: "Ann", location_count: 3, associate_count: "10", created_at: "t" },
      { id: "d2", owner_id: null, name: "Zed", created_at: "t" },
    ] });
    db.queue("users", { data: [{ id: U1, email: "own@x.com" }] });
    db.queue("cohorts", { data: [{ dso_id: D1 }, { dso_id: D1 }] });
    const res = await api().get("/admin/dsos").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body[0]).toEqual({
      id: D1, name: "Acme", contactName: "Ann", contactRole: null, email: null, phone: null,
      locationCount: 3, associateCount: "10", ownerId: U1, ownerEmail: "own@x.com", cohortCount: 2, createdAt: "t",
    });
    expect(res.body[1]).toMatchObject({ ownerEmail: null, cohortCount: 0 });
  });

  it("rejects an invalid body", async () => {
    const h = admin();
    expect((await api().post("/admin/dsos").set("Authorization", h).send({})).status).toBe(400);
    expect((await api().post("/admin/dsos").set("Authorization", h).send({ name: "x", locationCount: 99999 })).status).toBe(400);
    expect((await api().post("/admin/dsos").set("Authorization", h).send({ name: "x".repeat(121) })).status).toBe(400);
    expect(db.callsFor("dsos")).toHaveLength(0);
  });

  it("USER_NOT_FOUND / OWNER_NOT_DSO / OWNER_TAKEN", async () => {
    const h = admin();
    let res = await api().post("/admin/dsos").set("Authorization", h).send({ name: "A", ownerEmail: "no@x.com" });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe("USER_NOT_FOUND");

    db.queue("users", { data: { id: U1, email: "d@x.com", role: "dentist" } });
    res = await api().post("/admin/dsos").set("Authorization", h).send({ name: "A", ownerEmail: "d@x.com" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("OWNER_NOT_DSO");

    db.queue("users", { data: { id: U1, email: "d@x.com", role: "dso" } });
    db.queue("dsos", { data: { id: "other" } });
    res = await api().post("/admin/dsos").set("Authorization", h).send({ name: "A", ownerEmail: "d@x.com" });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("OWNER_TAKEN");
    expect(db.callsFor("dsos", "insert")).toHaveLength(0);
  });

  it("creates a DSO linked to its owner", async () => {
    db.queue("users", { data: { id: U1, email: "o@x.com", role: "dso" } });
    db.queue("dsos", { data: null }, { data: { id: D1, owner_id: U1, name: "Acme", created_at: "t" } });
    const res = await api().post("/admin/dsos").set("Authorization", admin())
      .send({ name: "Acme", contactName: "Ann", ownerEmail: "o@x.com", locationCount: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: D1, name: "Acme", ownerId: U1, ownerEmail: "o@x.com", cohortCount: 0 });
    expect(db.callsFor("dsos", "insert")[0].payload).toMatchObject({ name: "Acme", contact_name: "Ann", owner_id: U1, location_count: 2 });
  });

  it("PUT unlinks the owner with ownerEmail \"\" and 404s on unknown id", async () => {
    const h = admin();
    db.queue("dsos", { data: { id: D1, owner_id: null, name: "Acme", created_at: "t" } });
    db.queue("cohorts", { data: null, count: 4 });
    const res = await api().put(`/admin/dsos/${D1}`).set("Authorization", h).send({ ownerEmail: "" });
    expect(res.status).toBe(200);
    expect(db.callsFor("dsos", "update")[0].payload).toEqual({ owner_id: null });
    expect(res.body).toMatchObject({ ownerId: null, ownerEmail: null, cohortCount: 4 });

    expect((await api().put(`/admin/dsos/${D1}`).set("Authorization", h).send({ name: "N" })).status).toBe(404);
  });
});

describe("cohorts", () => {
  it("lists cohorts with members using one members query and one users query", async () => {
    db.queue("cohorts", { data: [{ id: C1, dso_id: D1, program_title: "Implants", destination: "Cairo", dates: "May", created_at: "t" }] });
    db.queue("cohort_members", { data: [{ id: M1, cohort_id: C1, booking_id: "b1", user_id: U1, status: "booked", cases_completed: 2, completion: null }] });
    db.queue("users", { data: [{ id: U1, first_name: "Jo", last_name: "Doe", email: "jo@x.com" }] });
    const res = await api().get(`/admin/dsos/${D1}/cohorts`).set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{
      id: C1, programId: null, programTitle: "Implants", destination: "Cairo", dates: "May", createdAt: "t",
      members: [{ id: M1, userId: U1, name: "Jo Doe", email: "jo@x.com", bookingId: "b1", status: "booked", casesCompleted: 2, completion: null }],
    }]);
    expect(db.callsFor("cohort_members")).toHaveLength(1);
    expect(db.callsFor("users").filter(c => c.filters.some(f => f[0] === "in"))).toHaveLength(1);
  });

  it("creates a cohort (programTitle required)", async () => {
    const h = admin();
    expect((await api().post(`/admin/dsos/${D1}/cohorts`).set("Authorization", h).send({})).status).toBe(400);
    db.queue("cohorts", { data: { id: C1, program_title: "Perio", created_at: "t" } });
    const res = await api().post(`/admin/dsos/${D1}/cohorts`).set("Authorization", h).send({ programTitle: "Perio", destination: "Cairo" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: C1, programTitle: "Perio", members: [] });
    expect(db.callsFor("cohorts", "insert")[0].payload).toMatchObject({ dso_id: D1, program_title: "Perio", destination: "Cairo" });
  });

  it("deletes a cohort and a member with 204", async () => {
    const h = admin();
    expect((await api().delete(`/admin/cohorts/${C1}`).set("Authorization", h)).status).toBe(204);
    expect((await api().delete(`/admin/cohort-members/${M1}`).set("Authorization", h)).status).toBe(204);
    expect(db.callsFor("cohorts", "delete")).toHaveLength(1);
    expect(db.callsFor("cohort_members", "delete")).toHaveLength(1);
  });

  describe("POST /admin/cohorts/:id/members", () => {
    const add = (email = "jo@x.com") => api().post(`/admin/cohorts/${C1}/members`).set("Authorization", admin()).send({ email });

    it("USER_NOT_FOUND", async () => {
      const res = await add();
      expect(res.status).toBe(404);
      expect(res.body.code).toBe("USER_NOT_FOUND");
    });
    it("NOT_DENTIST", async () => {
      db.queue("users", { data: { id: U1, email: "jo@x.com", role: "dso" } });
      const res = await add();
      expect(res.status).toBe(400);
      expect(res.body.code).toBe("NOT_DENTIST");
    });
    it("ALREADY_MEMBER", async () => {
      db.queue("users", { data: { id: U1, email: "jo@x.com", role: "dentist" } });
      db.queue("cohort_members", { data: { id: M1 } });
      const res = await add();
      expect(res.status).toBe(409);
      expect(res.body.code).toBe("ALREADY_MEMBER");
      expect(db.callsFor("cohort_members", "insert")).toHaveLength(0);
    });
    it("adds the member and links their current booking", async () => {
      db.queue("users", { data: { id: U1, first_name: "Jo", last_name: "Doe", email: "jo@x.com", role: "dentist" } });
      db.queue("cohort_members", { data: null }, { data: { id: M1, cohort_id: C1, user_id: U1, booking_id: "b9", status: "booked", cases_completed: null, completion: null } });
      db.queue("bookings", { data: [{ id: "b9" }] });
      const res = await add();
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: M1, userId: U1, name: "Jo Doe", email: "jo@x.com", bookingId: "b9", status: "booked", casesCompleted: null, completion: null });
      expect(db.callsFor("cohort_members", "insert")[0].payload).toEqual({ cohort_id: C1, user_id: U1, booking_id: "b9" });
    });
  });
});

describe("associate requests", () => {
  const request = (over: any = {}) => ({
    id: R1, dso_id: D1, cohort_id: C1, status: "pending", note: null, admin_notes: null, created_at: "t", decided_at: null,
    associates: [
      { name: "A", email: "A@x.com" }, { name: "B", email: "b@x.com" },
      { name: "C", email: "c@x.com" }, { name: "D", email: "d@x.com" },
    ],
    ...over,
  });

  it("lists requests joined with DSO and cohort names", async () => {
    db.queue("dso_associate_requests", { data: [request()] });
    db.queue("dsos", { data: [{ id: D1, name: "Acme" }] });
    db.queue("cohorts", { data: [{ id: C1, program_title: "Implants" }] });
    const res = await api().get("/admin/associate-requests?status=pending").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({ id: R1, dsoName: "Acme", cohortTitle: "Implants", status: "pending" });
    expect(res.body.items[0].associates[0]).toEqual({ name: "A", email: "a@x.com" });
    expect(db.callsFor("dso_associate_requests")[0].filters).toContainEqual(["eq", ["status", "pending"]]);
  });

  it("returns notInstalled before migration 0006", async () => {
    db.queue("dso_associate_requests", { error: { code: "42P01", message: 'relation "dso_associate_requests" does not exist' } as any });
    const res = await api().get("/admin/associate-requests").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });

  it("approve: sorts associates into added / notFound / alreadyMember", async () => {
    db.queue("dso_associate_requests", { data: request() });
    db.queue("cohorts", { data: { id: C1, dso_id: D1 } });
    db.queue("users", { data: [
      { id: "ua", email: "a@x.com", role: "dentist" },
      { id: "ub", email: "b@x.com", role: "dso" },
      { id: "ud", email: "d@x.com", role: "dentist" },
    ] });
    db.queue("cohort_members", { data: [{ user_id: "ud" }] });
    db.queue("bookings", { data: [{ id: "bk-a", user_id: "ua" }] });
    const res = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", admin()).send({});
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ added: ["a@x.com"], notFound: ["b@x.com", "c@x.com"], alreadyMember: ["d@x.com"] });
    expect(db.callsFor("cohort_members", "insert")[0].payload).toEqual([{ cohort_id: C1, user_id: "ua", booking_id: "bk-a" }]);
    const upd = db.callsFor("dso_associate_requests", "update")[0];
    expect(upd.payload).toMatchObject({ status: "approved", cohort_id: C1 });
    expect(upd.payload.decided_at).toBeTruthy();
  });

  it("approve uses the cohortId from the body and 400 NO_COHORT when there is none", async () => {
    const h = admin();
    db.queue("dso_associate_requests", { data: request({ cohort_id: null }) });
    let res = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", h).send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("NO_COHORT");

    db.queue("dso_associate_requests", { data: request({ cohort_id: null, associates: [] }) });
    db.queue("cohorts", { data: { id: C1, dso_id: D1 } });
    res = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", h).send({ cohortId: C1 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ added: [], notFound: [], alreadyMember: [] });
    expect(db.callsFor("dso_associate_requests", "update")[0].payload.cohort_id).toBe(C1);
  });

  it("approve refuses a cohort that belongs to another DSO (or does not exist)", async () => {
    const h = admin();
    db.queue("dso_associate_requests", { data: request({ cohort_id: null }) });
    db.queue("cohorts", { data: { id: C1, dso_id: "other-dso" } });
    let res = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", h).send({ cohortId: C1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("COHORT_MISMATCH");

    db.queue("dso_associate_requests", { data: request({ cohort_id: null }) });
    res = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", h).send({ cohortId: C1 });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("COHORT_MISMATCH");
    expect(db.callsFor("cohort_members", "insert")).toHaveLength(0);
    expect(db.callsFor("dso_associate_requests", "update")).toHaveLength(0);
  });

  it("409 when the request is not pending (approve and reject)", async () => {
    const h = admin();
    db.queue("dso_associate_requests", { data: request({ status: "approved" }) }, { data: request({ status: "rejected" }) });
    const a = await api().put(`/admin/associate-requests/${R1}/approve`).set("Authorization", h).send({});
    const r = await api().put(`/admin/associate-requests/${R1}/reject`).set("Authorization", h).send({});
    expect(a.status).toBe(409);
    expect(r.status).toBe(409);
    expect(db.callsFor("dso_associate_requests", "update")).toHaveLength(0);
    expect(db.callsFor("cohort_members", "insert")).toHaveLength(0);
  });

  it("reject stores the reason; 404 for unknown; 503 before migration", async () => {
    const h = admin();
    db.queue("dso_associate_requests", { data: request() });
    const res = await api().put(`/admin/associate-requests/${R1}/reject`).set("Authorization", h).send({ reason: "Full" });
    expect(res.status).toBe(200);
    expect(db.callsFor("dso_associate_requests", "update")[0].payload).toMatchObject({ status: "rejected", admin_notes: "Full" });

    expect((await api().put(`/admin/associate-requests/${R1}/reject`).set("Authorization", h).send({})).status).toBe(404);

    db.queue("dso_associate_requests", { error: { code: "PGRST205", message: "missing" } as any });
    const m = await api().put(`/admin/associate-requests/${R1}/reject`).set("Authorization", h).send({});
    expect(m.status).toBe(503);
    expect(m.body.code).toBe("MIGRATION_REQUIRED");
  });
});

describe("/admin/users", () => {
  it("lists users with disabled resolved from auth for the page", async () => {
    db.bannedUntil.set(U1, new Date(Date.now() + 86_400_000).toISOString());
    db.queue("users", { data: [
      { id: U1, first_name: "Jo", last_name: "Doe", email: "jo@x.com", role: "dentist", phone: "1", country: "EG", created_at: "t" },
      { id: U2, first_name: null, last_name: null, email: "k@x.com", role: "dso", phone: null, country: null, created_at: "t" },
    ], count: 7 });
    const res = await api().get("/admin/users?role=dentist&q=100%25_a,b&limit=2").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
    expect(res.body.items.map((i: any) => i.disabled)).toEqual([true, false]);
    expect(res.body.items[0]).toMatchObject({ firstName: "Jo", lastName: "Doe", email: "jo@x.com" });
    const f = db.callsFor("users").find(c => c.filters.some(x => x[0] === "or"))!.filters;
    expect(f).toContainEqual(["eq", ["role", "dentist"]]);
    const or = f.find(x => x[0] === "or")![1][0] as string;
    expect(or).toContain("ilike.%100\\%\\_a b%");
  });

  it("rejects a bad role filter and limit > 100", async () => {
    const h = admin();
    expect((await api().get("/admin/users?role=clinic").set("Authorization", h)).status).toBe(400);
    expect((await api().get("/admin/users?limit=500").set("Authorization", h)).status).toBe(400);
  });

  it("role change: SELF guard, validation, success, 404", async () => {
    const h = admin(); // caller id is "admin-id"
    let res = await api().put("/admin/users/admin-id/role").set("Authorization", h).send({ role: "dentist" });
    // not a uuid -> 400 INVALID before SELF; use a real uuid caller below
    expect(res.status).toBe(400);

    const me = db.loginAs("me", "admin", U1);
    res = await api().put(`/admin/users/${U1}/role`).set("Authorization", me).send({ role: "dentist" });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("SELF");
    expect(db.callsFor("users", "update")).toHaveLength(0);

    expect((await api().put(`/admin/users/${U2}/role`).set("Authorization", me).send({ role: "clinic" })).status).toBe(400);

    db.queue("users", { data: { id: U2, role: "provider" } });
    res = await api().put(`/admin/users/${U2}/role`).set("Authorization", me).send({ role: "provider" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: U2, role: "provider" });
    expect(db.callsFor("users", "update")[0].payload.role).toBe("provider");

    expect((await api().put(`/admin/users/${U2}/role`).set("Authorization", me).send({ role: "dso" })).status).toBe(404);
  });

  it("disable bans, enable lifts, self-disable is refused", async () => {
    const me = db.loginAs("me", "admin", U1);
    const admin_ = fakeSupabase.auth.admin;
    let res = await api().put(`/admin/users/${U2}/disable`).set("Authorization", me);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: U2, disabled: true });
    expect(admin_.updateUserById).toHaveBeenLastCalledWith(U2, { ban_duration: "876000h" });

    res = await api().put(`/admin/users/${U2}/enable`).set("Authorization", me);
    expect(res.body).toEqual({ id: U2, disabled: false });
    expect(admin_.updateUserById).toHaveBeenLastCalledWith(U2, { ban_duration: "none" });

    res = await api().put(`/admin/users/${U1}/disable`).set("Authorization", me);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("SELF");
    expect(admin_.updateUserById).toHaveBeenCalledTimes(2);
  });

  it("reset-password sends the recovery email with the client redirect", async () => {
    db.queue("users", { data: { email: "jo@x.com" } });
    const res = await api().post(`/admin/users/${U2}/reset-password`).set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sent: true });
    expect(fakeSupabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("jo@x.com", { redirectTo: "http://localhost:5173/reset-password" });
    expect((await api().post(`/admin/users/${U2}/reset-password`).set("Authorization", admin())).status).toBe(404);
  });
});

describe("/admin/enquiries", () => {
  const dsoRow = { id: R1, org_name: "Acme", contact_name: "Ann", email: "a@x.com", created_at: "t" };

  it("maps DSO consultations with status", async () => {
    db.queue("dso_consultations", { data: [{ ...dsoRow, status: "contacted", admin_notes: "called", preferred_destination: "Cairo" }] });
    const res = await api().get("/admin/enquiries/dso?status=contacted").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({ id: R1, orgName: "Acme", status: "contacted", adminNotes: "called", preferredDestination: "Cairo" });
    expect(res.body.notInstalled).toBeUndefined();
  });

  it("falls back to status new + notInstalled when the status column is missing", async () => {
    db.queue("dso_consultations", { error: { code: "42703", message: "column status does not exist" } as any }, { data: [dsoRow] });
    const res = await api().get("/admin/enquiries/dso?status=new").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body.notInstalled).toBe(true);
    expect(res.body.items[0]).toMatchObject({ orgName: "Acme", status: "new", adminNotes: null });
  });

  it("before 0006, a contacted/closed filter returns nothing (legacy rows all count as new)", async () => {
    db.queue("dso_consultations", { error: { code: "42703", message: "column status does not exist" } as any }, { data: [dsoRow] });
    const res = await api().get("/admin/enquiries/dso?status=closed").set("Authorization", admin());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });

  it("returns an empty notInstalled list when the table itself is missing", async () => {
    const err = { error: { code: "42P01", message: "x" } as any };
    db.queue("contact_messages", err, err);
    const res = await api().get("/admin/enquiries/contact").set("Authorization", admin());
    expect(res.body).toEqual({ items: [], notInstalled: true });
  });

  it("maps contact message columns", async () => {
    db.queue("contact_messages", { data: [{ id: R1, full_name: "Bo", email: "b@x.com", phone: "1", subject: "Other", message: "hello there", user_id: U1, booking_id: null, status: "new", admin_notes: null, created_at: "t" }] });
    const res = await api().get("/admin/enquiries/contact").set("Authorization", admin());
    expect(res.body.items[0]).toEqual({ id: R1, name: "Bo", email: "b@x.com", phone: "1", subject: "Other", message: "hello there", userId: U1, bookingId: null, status: "new", adminNotes: null, createdAt: "t" });
  });

  it("updates status and notes; validates; 404; 503 before migration", async () => {
    const h = admin();
    db.queue("contact_messages", { data: { id: R1, full_name: "Bo", email: "b@x.com", status: "closed", admin_notes: "done", created_at: "t" } });
    const res = await api().put(`/admin/enquiries/contact/${R1}`).set("Authorization", h).send({ status: "closed", adminNotes: "done" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "closed", adminNotes: "done", name: "Bo" });
    expect(db.callsFor("contact_messages", "update")[0].payload).toMatchObject({ status: "closed", admin_notes: "done" });

    expect((await api().put(`/admin/enquiries/contact/${R1}`).set("Authorization", h).send({ status: "weird" })).status).toBe(400);
    expect((await api().put(`/admin/enquiries/contact/${R1}`).set("Authorization", h).send({})).status).toBe(400);
    expect((await api().put(`/admin/enquiries/other/${R1}`).set("Authorization", h).send({ status: "new" })).status).toBe(400);
    expect((await api().put(`/admin/enquiries/dso/${R1}`).set("Authorization", h).send({ status: "new" })).status).toBe(404);

    db.queue("dso_consultations", { error: { code: "42703", message: "column" } as any });
    const m = await api().put(`/admin/enquiries/dso/${R1}`).set("Authorization", h).send({ status: "new" });
    expect(m.status).toBe(503);
    expect(m.body).toEqual({ error: "Run migration 0006 to enable this feature.", code: "MIGRATION_REQUIRED" });
  });
});

describe("POST /admin/leads/:id/booking", () => {
  const lead = (over: any = {}) => ({ id: L1, status: "approved", type: "dentist", user_id: null, email: "Jo@X.com", procedure_interest: "Implants", destination: "Cairo", date_start: null, date_end: null, budget: 1000, ...over });
  const post = () => api().post(`/admin/leads/${L1}/booking`).set("Authorization", admin());

  it("404 for an unknown lead", async () => {
    expect((await post()).status).toBe(404);
  });
  it("NOT_APPROVED", async () => {
    db.queue("applications", { data: lead({ status: "pending_review" }) });
    const res = await post();
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("NOT_APPROVED");
  });
  it("NO_ACCOUNT when no user matches the email", async () => {
    db.queue("applications", { data: lead() });
    const res = await post();
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("NO_ACCOUNT");
    expect(db.callsFor("bookings")).toHaveLength(0);
  });
  it("EXISTS (409) with the existing bookingId", async () => {
    db.queue("applications", { data: lead() });
    db.queue("users", { data: { id: U1 } });
    db.queue("bookings", { data: { id: "bk1" } });
    const res = await post();
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: "EXISTS", bookingId: "bk1" });
    expect(db.callsFor("bookings", "insert")).toHaveLength(0);
  });
  it("201 creates the booking via the email-matched user", async () => {
    db.queue("applications", { data: lead() });
    db.queue("users", { data: { id: U1 } });
    db.queue("bookings", { data: null }, { data: { id: "bk2" } });
    const res = await post();
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ bookingId: "bk2" });
    expect(db.callsFor("bookings", "insert")[0].payload).toMatchObject({ application_id: L1, user_id: U1, status: "active", total_price: 1000, deposit_amount: 200 });
  });
  it("uses application.user_id without an email lookup", async () => {
    db.queue("applications", { data: lead({ user_id: U2 }) });
    db.queue("bookings", { data: null }, { data: { id: "bk3" } });
    expect((await post()).status).toBe(201);
    expect(db.callsFor("users").filter(c => c.filters.some(f => f[0] === "ilike"))).toHaveLength(0);
  });
});

describe("signup does not auto-link bookings by email", () => {
  const body = {
    firstName: "Jane", lastName: "Doe", username: "janedoe", email: "Jane@Example.com",
    phone: "+201234567890", country: "Egypt", role: "dentist", password: "Str0ng!Pass",
  };

  // Emails are auto-confirmed at signup, so linking by email would hand an applicant's booking to
  // whoever registers their address first.
  it("never reads applications or creates bookings during signup", async () => {
    db.queue("users", { data: null }); // username free
    db.queue("applications", { data: [{ id: L1, email: "jane@example.com" }] });
    const res = await api().post("/auth/signup").send(body);
    expect(res.status).toBe(201);
    expect(db.callsFor("applications")).toHaveLength(0);
    expect(db.callsFor("bookings")).toHaveLength(0);
  });
});


describe("Wave 2 review safeguards", () => {
  it("refuses a disabled (banned) account even with a valid token", async () => {
    const h = db.loginAs("banned", "dentist");
    (db.users.get("banned") as any).banned_until = "2999-01-01T00:00:00Z";
    const r = await api().get("/auth/me").set("Authorization", h);
    expect(r.status).toBe(403);
    expect(r.body.code).toBe("ACCOUNT_DISABLED");
  });

  it("only creates bookings for dentist leads", async () => {
    const h = db.loginAs("adm", "admin");
    db.queue("applications", { data: { id: "11111111-1111-4111-8111-111111111111", status: "approved", type: "dso", email: "x@y.com" }, error: null });
    const r = await api().post("/admin/leads/11111111-1111-4111-8111-111111111111/booking").set("Authorization", h);
    expect(r.status).toBe(400);
    expect(r.body.code).toBe("NOT_DENTIST");
  });
});
