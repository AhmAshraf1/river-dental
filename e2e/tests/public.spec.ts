import { test, expect } from "@playwright/test";

test.describe("public pages load", () => {
  test("home loads and renders a navigation", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.status() ?? 0).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    // The public nav is hidden below md, so check it is in the DOM rather than visible.
    await expect(page.locator("nav").first()).toBeAttached();
  });

  const pages: { path: string; heading: RegExp }[] = [
    { path: "/apply", heading: /Program Application/i },
    { path: "/for-dsos/apply", heading: /Request a DSO Consultation/i },
    { path: "/provider-apply", heading: /Partner Provider Application/i },
    { path: "/signup", heading: /Create your account/i },
    { path: "/login", heading: /Welcome back/i },
  ];

  for (const p of pages) {
    test(`${p.path} loads and shows its heading`, async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res?.status() ?? 0).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible();
    });
  }
});
