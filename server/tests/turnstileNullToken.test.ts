import { describe, it, expect } from "vitest";
import { api } from "./helpers/app";
import { db } from "./helpers/fakeSupabase";

// The site sends turnstileToken: null while Turnstile is switched off (no site key).
// Every public form must accept that instead of failing validation.
describe("public forms accept turnstileToken: null while Turnstile is off", () => {
  it.each(["/applications", "/dso-consultations", "/provider-applications", "/contact", "/auth/signup"])(
    "%s never rejects the null token", async (path) => {
      const res = await api().post(path).send({ turnstileToken: null });
      expect(res.status).toBe(400); // the empty form itself is still invalid
      expect(res.body.details).toBeDefined();
      expect(res.body.details.turnstileToken).toBeUndefined();
    });

  it("saves a full provider application (201)", async () => {
    db.queue("provider_applications", { data: null }, { data: { id: "123e4567-e89b-12d3-a456-426614174000" } });
    const res = await api().post("/provider-applications").send({
      legalName: "Acme Dental LLC", providerType: "Training Center", street: "1 Main St", city: "Cairo",
      country: "Egypt", crNumber: "CR-1", chairs: 4, specialties: ["Implants"], quoteTime: "24h",
      agreeTerms: true, email: "info@acme.com", phone: "+201001234567", website: "https://www.example.com",
      hours: "", turnstileToken: null,
    });
    expect(res.status).toBe(201);
  });
});
