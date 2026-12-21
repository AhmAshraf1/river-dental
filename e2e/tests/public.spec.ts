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
    { path: "/terms/dentists", heading: /Terms and Conditions for Dentists/i },
    { path: "/terms/providers", heading: /Training Provider Terms/i },
    { path: "/privacy-policy", heading: /Privacy Policy/i },
  ];

  for (const p of pages) {
    test(`${p.path} loads and shows its heading`, async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res?.status() ?? 0).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible();
    });
  }

  test("footer links to the privacy policy only; the old agreement redirects", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy-policy");
    await expect(footer.getByRole("link", { name: /terms|agreement/i })).toHaveCount(0);
    await page.goto("/user-agreement");
    await expect(page).toHaveURL(/\/terms\/dentists$/);
  });
});
