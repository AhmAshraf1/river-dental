import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db, sendEmailMock } from "./helpers/fakeSupabase";

const valid = {
  fullName: "Jane Doe", email: "jane@example.com", phone: "+201001234567",
  subject: "General Enquiry", message: "I would like more information please.",
};

describe("POST /contact", () => {
  it("stores the message and notifies admin", async () => {
    db.queue("contact_messages", { data: { id: "m1" } });
    const res = await api().post("/contact").send(valid);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: "m1" });
    expect(sendEmailMock).toHaveBeenCalledOnce();
  });

  it.each(["General Enquiry", "Program Information", "DSO / Group Training", "Partnership Opportunity", "Technical Support", "Other"])(
    "accepts subject %s", async (subject) => {
      db.queue("contact_messages", { data: { id: "m" } });
      expect((await api().post("/contact").send({ ...valid, subject })).status).toBe(201);
    });

  it("rejects a subject outside the enum", async () => {
    const res = await api().post("/contact").send({ ...valid, subject: "Spam" });
    expect(res.status).toBe(400);
    expect(res.body.details.subject).toBeDefined();
  });

  it("enforces message min (10) and max (5000) length", async () => {
    expect((await api().post("/contact").send({ ...valid, message: "short" })).status).toBe(400);
    expect((await api().post("/contact").send({ ...valid, message: "a".repeat(5001) })).status).toBe(400);
    db.queue("contact_messages", { data: { id: "m" } });
    expect((await api().post("/contact").send({ ...valid, message: "a".repeat(5000) })).status).toBe(201);
  });

  it("rejects bad email/phone/name", async () => {
    expect((await api().post("/contact").send({ ...valid, email: "x" })).status).toBe(400);
    expect((await api().post("/contact").send({ ...valid, phone: "1" })).status).toBe(400);
    expect((await api().post("/contact").send({ ...valid, fullName: "<b>1</b>" })).status).toBe(400);
  });

  it("500 when save fails and no email is sent", async () => {
    db.queue("contact_messages", { error: { message: "x" } });
    expect((await api().post("/contact").send(valid)).status).toBe(500);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });
});
