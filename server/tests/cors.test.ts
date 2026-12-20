import { describe, it, expect, afterEach } from "vitest";
import { api } from "./helpers/app";

describe("CORS origins (CLIENT_URL + ALLOWED_ORIGINS)", () => {
  const saved = { c: process.env.CLIENT_URL, a: process.env.ALLOWED_ORIGINS };
  afterEach(() => { process.env.CLIENT_URL = saved.c; process.env.ALLOWED_ORIGINS = saved.a; });

  it("allows the main site and the extra origin, refuses others", async () => {
    process.env.CLIENT_URL = "https://riverdentaltraining.co.uk";
    process.env.ALLOWED_ORIGINS = "https://river-dental.home-dashboard-381.workers.dev/, https://x.test";
    const main = await api().get("/health").set("Origin", "https://riverdentaltraining.co.uk");
    expect(main.headers["access-control-allow-origin"]).toBe("https://riverdentaltraining.co.uk");
    const old = await api().get("/health").set("Origin", "https://river-dental.home-dashboard-381.workers.dev");
    expect(old.headers["access-control-allow-origin"]).toBe("https://river-dental.home-dashboard-381.workers.dev");
    const bad = await api().get("/health").set("Origin", "https://evil.example");
    expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("works with only CLIENT_URL set", async () => {
    process.env.CLIENT_URL = "https://riverdentaltraining.co.uk";
    delete process.env.ALLOWED_ORIGINS;
    const r = await api().get("/health").set("Origin", "https://riverdentaltraining.co.uk");
    expect(r.headers["access-control-allow-origin"]).toBe("https://riverdentaltraining.co.uk");
  });
});
