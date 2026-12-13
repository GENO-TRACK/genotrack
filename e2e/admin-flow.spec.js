import { test, expect } from "@playwright/test";
import { login, setLanguage, watchErrors } from "./helpers.js";

// Admin / Ministry account (full access).
// These tests open the admin pages and use the controls whose class names
// and labels are known from the page files. They do not change any data
// that other tests depend on.

async function start(page, path) {
  await login(page, "admin");
  await page.goto(path);
}

// ------------------------------------------------------------ DNA Comparison
test.describe("admin: DNA Comparison", () => {
  test("opens with the match score and both specimens", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "/admin/comparison");

    await expect(page.locator(".cp-prob")).toBeVisible();
    await expect(page.locator(".cp-prob")).toContainText("99.6");
    // Two specimen cards plus the score card.
    await expect(page.locator(".cp-spec")).toHaveCount(2);
    await expect(page.locator(".cp-score")).toHaveCount(1);
    await expect(page.locator(".cp-alleles .cp-allele")).toHaveCount(2);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the alignment shows both loci and the legend counts add up", async ({ page }) => {
    await start(page, "/admin/comparison");

    await expect(page.locator(".cp-locus")).toHaveCount(2);
    // 2 loci x 13 bases = 26 cells.
    const cells = page.locator(".cp-base");
    await expect(cells).toHaveCount(26);
    // The demo data has exactly one mismatch.
    await expect(page.locator(".cp-base.mut")).toHaveCount(1);
    await expect(page.locator(".cp-base.full")).toHaveCount(25);
  });

  test("Toggle Heatmap hides the letters and toggling again brings them back", async ({ page }) => {
    await start(page, "/admin/comparison");

    const first = page.locator(".cp-base").first();
    await expect(first).toHaveText(/[ACGT]/);

    await page.getByRole("button", { name: "Toggle Heatmap" }).click();
    await expect(page.locator(".cp-loci.heat")).toHaveCount(1);
    await expect(first).toHaveText("");

    await page.getByRole("button", { name: "Toggle Heatmap" }).click();
    await expect(page.locator(".cp-loci.heat")).toHaveCount(0);
    await expect(first).toHaveText(/[ACGT]/);
  });

  test("Flag toggles its note, and Sign & Authorize locks itself", async ({ page }) => {
    await start(page, "/admin/comparison");

    await expect(page.locator(".cp-flagged")).toHaveCount(0);
    await page.locator(".cp-verdict-actions .sf-btn").first().click();
    await expect(page.locator(".cp-flagged")).toHaveCount(1);
    await page.locator(".cp-verdict-actions .sf-btn").first().click();
    await expect(page.locator(".cp-flagged")).toHaveCount(0);

    const sign = page.locator(".cp-verdict-actions .sf-btn.primary");
    await expect(sign).toBeEnabled();
    await sign.click();
    await expect(page.locator(".cp-signed")).toHaveCount(1);
    await expect(sign).toBeDisabled();
  });
});

// --------------------------------------------------------------- DNA Samples
test.describe("admin: DNA Samples", () => {
  test("the library opens with rows and the Add New Sample button works", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "/admin/samples");

    await expect(page.locator("table tbody tr").first()).toBeVisible();
    await page.locator(".sm-add").first().click();
    await page.waitForURL(/\/admin\/samples\/new/);
    await expect(page.locator("body")).not.toContainText("Cannot GET");

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("an unmatched search shows the empty state", async ({ page }) => {
    await start(page, "/admin/samples");
    await page.locator('.sm-filters input[type="search"]').fill("ZZZ-NOT-A-SAMPLE");
    await expect(page.locator("table tbody tr td.sm-empty")).toHaveCount(1);
  });
});

test("the dashboard search opens a matching admin page", async ({ page }) => {
  await start(page, "/admin/profile");

  const search = page.getByRole("searchbox", {
    name: "Search dashboard pages...",
  });
  await search.fill("DNA Samples");
  await page.getByRole("option", { name: "DNA Samples" }).click();

  await expect(page).toHaveURL(/\/admin\/samples$/);
  await expect(page.locator("table tbody tr").first()).toBeVisible();
});

test("the dashboard search does not show pages outside the user's role", async ({ page }) => {
  await login(page, "hospital_staff");

  const search = page.getByRole("searchbox", {
    name: "Search dashboard pages...",
  });
  await search.fill("/hospital/risk");
  await expect(page.getByRole("status")).toHaveText("No matching pages for your role.");

  await search.press("Enter");
  await expect(page).toHaveURL(/\/hospital\/profile$/);
});

// --------------------------------------------------- Other admin pages open
test.describe("admin: every other page opens without errors", () => {
  const PAGES = [
    "/admin/profile",
    "/admin/custody",
    "/admin/risk",
    "/admin/family",
    "/admin/reports",
    "/admin/notifications",
    "/admin/settings/permissions",
    "/admin/settings",
  ];
  for (const path of PAGES) {
    test(`${path} opens`, async ({ page }) => {
      const errors = watchErrors(page);
      await start(page, path);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page).toHaveURL(new RegExp(path.replace("/", "\\/") + "$"));
      expect(errors, errors.join("\n")).toEqual([]);
    });
  }
});

// ------------------------------------------------------------------- Arabic
test.describe("admin: Arabic and right-to-left", () => {
  test("the comparison page switches to RTL and shows no raw keys", async ({ page }) => {
    const errors = watchErrors(page);
    await setLanguage(page, "ar");
    await start(page, "/admin/comparison");

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    // A missing translation shows the key itself, such as "cp.title1".
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/\b(cp|nav|ad|sm|nt|st|rk|rp|fm|cu|pm)\.[a-z0-9.]+\b/);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the admin pages show no raw keys in Arabic", async ({ page }) => {
    await setLanguage(page, "ar");
    await login(page, "admin");
    const paths = [
      "/admin/profile",
      "/admin/samples",
      "/admin/custody",
      "/admin/risk",
      "/admin/family",
      "/admin/reports",
      "/admin/notifications",
      "/admin/settings",
    ];
    for (const p of paths) {
      await page.goto(p);
      await page.waitForTimeout(400);
      const text = await page.locator("body").innerText();
      expect(text, `raw key on ${p}`).not.toMatch(
        /\b(cp|nav|ad|sm|nt|st|rk|rp|fm|cu|pm)\.[a-z0-9.]+\b/,
      );
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }
  });
});
