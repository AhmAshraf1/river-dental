import { test, expect } from "@playwright/test";

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

// Read-only: signs in, opens the Provider Applications list and a detail view.
// Never clicks approve, decline or in-discussion.
test.describe("admin provider applications (read-only)", () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, "E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD not set");

  test("admin can view the provider applications list and detail", async ({ page }) => {
    await page.goto("/login");
    await page.locator("input[type=email]").first().fill(ADMIN_EMAIL!);
    await page.locator("input[type=password]").first().fill(ADMIN_PASSWORD!);
    await page.locator("button[type=submit]").first().click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"));

    await page.goto("/admin/provider-applications");
    await expect(page.getByRole("heading", { level: 2, name: "Provider Applications" })).toBeVisible();

    const emptyState = page.getByText("No provider applications yet.");
    const firstRow = page.locator("table tbody tr").filter({ hasNot: page.getByText("No provider applications yet.") }).first();

    await expect(page.locator("table").first().or(emptyState).first()).toBeVisible();

    if (await emptyState.isVisible()) {
      return;
    }
    await firstRow.click();
    await expect(page.getByText("CR number")).toBeVisible();
  });
});
