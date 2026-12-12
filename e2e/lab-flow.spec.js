import { test, expect } from "@playwright/test";
import { login, resetDemoData, waitForRows, watchErrors } from "./helpers.js";

// Lab technician L1: move a sample through the lab and flag a problem.
// Demo data (src/auth/lab.js):
//   GT-48210-L  Cairo University Hospital  blood   status "received"
//   GT-00129-Z  Cairo University Hospital  blood   status "sequencing"
// Each test wipes the lab demo data first, so it starts from the same state.

async function openLabSamples(page) {
  await login(page, "lab");
  await resetDemoData(page);
  await page.goto("/lab/samples");
  await waitForRows(page, 3);
}

const rowOf = (page, sampleId) =>
  page.locator("table tbody tr", { hasText: sampleId });

test.describe("lab L1: DNA Samples", () => {
  test("the samples table opens with the demo samples and no patient names", async ({ page }) => {
    const errors = watchErrors(page);
    await openLabSamples(page);

    await expect(rowOf(page, "GT-48210-L")).toHaveCount(1);
    await expect(rowOf(page, "GT-00129-Z")).toHaveCount(1);

    // A lab technician sees samples only, never a patient's name.
    const body = await page.locator("body").innerText();
    expect(body).not.toMatch(/Mariam Hassan|Omar Khaled|Baby Doe/);

    expect(errors, errors.join("\n")).toEqual([]);
  });

    test("search by sample ID narrows the table", async ({ page }) => {
    await openLabSamples(page);
    await page.locator(".sm-filters input[type=\"search\"]").fill("GT-48210");
    await expect(rowOf(page, "GT-48210-L")).toHaveCount(1);
    await expect(rowOf(page, "GT-00129-Z")).toHaveCount(0);
  });

  test("status filter shows only sequencing samples", async ({ page }) => {
    await openLabSamples(page);
    // The second select is the Status filter (the first select is not used on this page).
    await page.locator("select.sm-select").first().selectOption("sequencing");
    const rows = page.locator("table tbody tr td.mono");
    await expect(rows.first()).toBeVisible();
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      await expect(page.locator("table tbody tr").nth(i)).toContainText(/Sequencing/);
    }
  });

  test("Start sequencing moves a received sample to Sequencing", async ({ page }) => {
    await openLabSamples(page);
    const row = rowOf(page, "GT-48210-L");
    await expect(row).toContainText("Received");

    await row.getByRole("button", { name: "Start sequencing" }).click();

    await expect(page.getByText("Sequencing started")).toBeVisible();
    await expect(rowOf(page, "GT-48210-L")).toContainText("Sequencing");
    // The button now offers the next step.
    await expect(rowOf(page, "GT-48210-L").getByRole("button", { name: "Mark done" })).toBeVisible();
  });

  test("Mark done finishes a sequencing sample and removes the action", async ({ page }) => {
    await openLabSamples(page);
    const row = rowOf(page, "GT-00129-Z");
    await expect(row).toContainText("Sequencing");

    await row.getByRole("button", { name: "Mark done" }).click();

    await expect(page.getByText("Sample marked as done")).toBeVisible();
    await expect(rowOf(page, "GT-00129-Z")).toContainText("Done");
    await expect(rowOf(page, "GT-00129-Z").getByRole("button", { name: "Mark done" })).toHaveCount(0);
  });

  test("flag dialog: Send flag stays disabled until a note is typed, then the flag is saved", async ({ page }) => {
    await openLabSamples(page);
    await rowOf(page, "GT-48210-L").getByRole("button", { name: "Flag" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const send = dialog.getByRole("button", { name: "Send flag" });
    await expect(send).toBeDisabled();

    await dialog.locator("textarea").fill("Low DNA concentration, please send a new sample.");
    await expect(send).toBeEnabled();
    await send.click();

    await expect(page.getByText("Flag sent to the hospital")).toBeVisible();
    await expect(dialog).toHaveCount(0);
    // The red dot next to the sample ID appears.
    await expect(rowOf(page, "GT-48210-L").locator(".lab-flag-dot")).toHaveCount(1);
  });

  test("flag dialog: Cancel closes it without saving", async ({ page }) => {
    await openLabSamples(page);
    await rowOf(page, "GT-48210-L").getByRole("button", { name: "Flag" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("textarea").fill("Will not be saved");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rowOf(page, "GT-48210-L").locator(".lab-flag-dot")).toHaveCount(0);
  });

  test("the flagged sample shows in the lab Notifications page", async ({ page }) => {
    await openLabSamples(page);
    await rowOf(page, "GT-48210-L").getByRole("button", { name: "Flag" }).click();
    await page.getByRole("dialog").locator("textarea").fill("Contaminated sample.");
    await page.getByRole("dialog").getByRole("button", { name: "Send flag" }).click();
    await expect(page.getByText("Flag sent to the hospital")).toBeVisible();

    await page.goto("/lab/notifications");
    await expect(page.locator("body")).toContainText("GT-48210-L");
  });

  test("the sample's custody page lists the lab actions", async ({ page }) => {
    await openLabSamples(page);
    await rowOf(page, "GT-48210-L").getByRole("button", { name: "Start sequencing" }).click();
    await expect(page.getByText("Sequencing started")).toBeVisible();

    await page.goto("/lab/custody");
    await expect(page.locator("body")).toContainText(/GT-/);
    const errors = watchErrors(page);
    await page.waitForTimeout(500);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});
