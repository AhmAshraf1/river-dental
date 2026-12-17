import { test, expect } from "@playwright/test";

const formPages = ["/apply", "/for-dsos/apply", "/provider-apply", "/signup"];

for (const path of formPages) {
  test(`${path} has no sideways scroll`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
}
