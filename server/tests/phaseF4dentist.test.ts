import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, sendEmailMock } from "./helpers/fakeSupabase";

const BID = "7b1f3c2e-9a4d-4c55-8e21-3f6a1b2c3d4e";
const dentist = () => db.loginAs("dent", "dentist", "u-dent");
const profile = { first_name: "Sara", last_name: "Nile", email: "Sara@X.com", phone: "+201001112222" };
const body = { subject: "booking", message: "I need to change my arrival date please." };

describe("POST /contact/support", () => {
  it("401 without a token, 403 for non-dentists", async () => {
    expect((await api().post("/contact/support").send(body)).status).toBe(401);
    const h = db.loginAs("prov", "provider", "u-prov");
    expect((await api().post("/contact/support").set("Authorization", h).send(body)).status).toBe(403);
    expect(db.callsFor("contact_messages", "insert")).toHaveLength(0);
  });

  it.each([
    [{ ...body, subject: "spam" }],
    [{ ...body, message: "short" }],
    [{ ...body, message: "a".repeat(2001) }],
    [{ ...body, bookingId: "not-a-uuid" }],
    [{ subject: "other" }],
  ])("400 on invalid %j", async (b) => {
    const res = await api().post("/contact/support").set("Authorization", dentist()).send(b);
    expect(res.status).toBe(400);
    expect(db.callsFor("contact_messages", "insert")).toHaveLength(0);
  });

  it("403 when the booking does not belong to the caller", async () => {
    const h = dentist();
    db.queue("bookings", { data: null });
    const res = await api().post("/contact/support").set("Authorization", h).send({ ...body, bookingId: BID });
    expect(res.status).toBe(403);
    const [call] = db.callsFor("bookings");
    expect(call.filters).toContainEqual(["eq", ["user_id", "u-dent"]]);
    expect(db.callsFor("contact_messages", "insert")).toHaveLength(0);
  });

  it("inserts with user details, linkage and status, then emails admin", async () => {
    const h = dentist();
    db.queue("bookings", { data: { id: BID } });
    db.queue("users", { data: profile });
    db.queue("contact_messages", { data: { id: "m1" } });
    const res = await api().post("/contact/support").set("Authorization", h).send({ ...body, bookingId: BID });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "m1" });
    const [ins] = db.callsFor("contact_messages", "insert");
    expect(ins.payload).toEqual({
      full_name: "Sara Nile", email: "sara@x.com", phone: "+201001112222",
      subject: "Support: booking", message: body.message,
      user_id: "u-dent", booking_id: BID, status: "new",
    });
    expect(sendEmailMock).toHaveBeenCalledOnce();
  });

  it("works without a bookingId (booking_id null)", async () => {
    const h = dentist();
    db.queue("users", { data: profile });
    db.queue("contact_messages", { data: { id: "m2" } });
    const res = await api().post("/contact/support").set("Authorization", h).send({ subject: "other", message: "Some general question here." });
    expect(res.status).toBe(201);
    expect(db.callsFor("contact_messages", "insert")[0].payload).toMatchObject({ subject: "Support: other", booking_id: null });
  });

  it("falls back without 0006 columns, prefixing the booking id", async () => {
    const h = dentist();
    db.queue("bookings", { data: { id: BID } });
    db.queue("users", { data: profile });
    db.queue("contact_messages", { error: { message: 'column "user_id" of relation "contact_messages" does not exist' } }, { data: { id: "m3" } });
    const res = await api().post("/contact/support").set("Authorization", h).send({ ...body, bookingId: BID });
    expect(res.status).toBe(201);
    const inserts = db.callsFor("contact_messages", "insert");
    expect(inserts).toHaveLength(2);
    expect(inserts[1].payload).toEqual({
      full_name: "Sara Nile", email: "sara@x.com", phone: "+201001112222",
      subject: "Support: booking", message: `Booking: ${BID}\n\n${body.message}`,
    });
  });

  it("500 on a non-schema insert error, no email", async () => {
    const h = dentist();
    db.queue("users", { data: profile });
    db.queue("contact_messages", { error: { message: "boom" } });
    expect((await api().post("/contact/support").set("Authorization", h).send(body)).status).toBe(500);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});

describe("GET /bookings/me real event timestamps", () => {
  const booking = { id: "bk1", status: "active", created_at: "2026-03-01T10:00:00Z", dates: "TBD", total_price: 0, deposit_amount: 0 };

  it("returns bookingCreatedAt, checklist updatedAt and material releasedAt (additive)", async () => {
    const h = dentist();
    db.queue("bookings", { data: [booking] });
    db.queue("users", { data: profile });
    db.queue("concierge_checklist", { data: [{ id: "c1", item: "Visa", is_done: true, updated_at: "2026-03-05T09:00:00Z" }] });
    db.queue("materials", { data: [
      { id: "m1", title: "Guide", type: "PDF", file_size: "1MB", file_url: "https://x/y.pdf", is_released: true, released_at: "2026-03-06T08:00:00Z" },
      { id: "m2", title: "Later", type: "PDF", file_size: "1MB", file_url: null, is_released: false, released_at: null },
    ] });
    const res = await api().get("/bookings/me").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.bookingCreatedAt).toBe("2026-03-01T10:00:00Z");
    expect(res.body.concierge.visa[0]).toEqual({ id: "c1", item: "Visa", done: true, updatedAt: "2026-03-05T09:00:00Z" });
    expect(res.body.materials[0]).toMatchObject({ id: "m1", released: true, releasedAt: "2026-03-06T08:00:00Z" });
    expect(res.body.materials[1]).toMatchObject({ id: "m2", released: false, releasedAt: null });
  });

  it("retries without the timestamp columns when they are missing", async () => {
    const h = dentist();
    db.queue("bookings", { data: [booking] });
    db.queue("users", { data: profile });
    db.queue("concierge_checklist",
      { error: { code: "42703", message: 'column concierge_checklist.updated_at does not exist' } },
      { data: [{ id: "c1", item: "Visa", is_done: false }] });
    db.queue("materials",
      { error: { code: "42703", message: 'column materials.released_at does not exist' } },
      { data: [{ id: "m1", title: "Guide", is_released: true, file_url: "https://x/y.pdf" }] });
    const res = await api().get("/bookings/me").set("Authorization", h);
    expect(res.status).toBe(200);
    expect(res.body.concierge.visa[0]).toMatchObject({ id: "c1", done: false, updatedAt: null });
    expect(res.body.materials[0]).toMatchObject({ id: "m1", released: true, releasedAt: null });
    expect(db.callsFor("concierge_checklist")).toHaveLength(2);
    expect(db.callsFor("materials")).toHaveLength(2);
  });
});
