import { test, expect, Page, Locator } from "@playwright/test";

// The country picker button is linked to its "Country" label (htmlFor/id),
// so its accessible name is the label text, not "Select country…".
function countryTrigger(page: Page): Locator {
  return page.getByLabel(/^Country\b/).first();
}

async function pickCountry(page: Page, search: string, name: RegExp) {
  await countryTrigger(page).click();
  await page.getByPlaceholder("Search country…").fill(search);
  await page.getByRole("button", { name }).first().click();
}

const countryForms = [
  { path: "/apply", label: "Program Application" },
  { path: "/for-dsos/apply", label: "Request a DSO Consultation" },
  { path: "/signup", label: "Create your account" },
];

for (const form of countryForms) {
  test.describe(`country picker dial codes on ${form.path}`, () => {
    test("Egypt gives +20 and United Kingdom gives +44", async ({ page }) => {
      await page.goto(form.path);
      await expect(page.getByRole("heading", { level: 1, name: form.label })).toBeVisible();
      // Read-only: the picker is opened and closed; nothing is submitted.
      await expect(countryTrigger(page)).toBeVisible();
      await expect(countryTrigger(page)).toContainText("Select country…");

      const phone = page.locator("input[type=tel]").first();

      await pickCountry(page, "Egypt", /Egypt/);
      await expect(phone).toHaveValue(/^\+20/);

      await pickCountry(page, "United Kingdom", /United Kingdom/);
      await expect(phone).toHaveValue(/^\+44/);
    });
  });
}

test("DSO form blocks Continue on empty step 1", async ({ page }) => {
  await page.goto("/for-dsos/apply");
  await expect(page.getByText("Step 1 of 4")).toBeVisible();

  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Organization name is required.")).toBeVisible();
  await expect(page.getByText("Step 1 of 4")).toBeVisible();
});
