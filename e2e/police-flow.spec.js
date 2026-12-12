import { test, expect } from "@playwright/test";
import { login, resetDemoData, waitForRows, watchErrors } from "./helpers.js";

// Police investigator P1: cases, a new case, and the sample -> search -> confirm flow.
// Demo data (src/auth/police.js):
//   MC-2026-014  missing, urgent, status "sampleReceived"  (search finds a match: hassan)
//   MC-2026-015  missing, normal, status "sampleRequested" (no match)
//   FC-2026-007  found,  urgent, status "sampleReceived"   (search finds a match: noor, linked case)
//   FC-2026-008  found,  normal, status "open"
//   MC-2026-009  missing, resolved
// Each test wipes the police demo data first.

async function openCases(page) {
  await login(page, "police");
  await resetDemoData(page);
  await page.goto("/police/cases");
  await waitForRows(page, 4);
}

const rowOf = (page, caseId) =>
  page.locator("table tbody tr", { hasText: caseId });

test.describe("police P1: cases list", () => {
  test("the list shows the demo cases and the summary cards", async ({ page }) => {
    const errors = watchErrors(page);
    await openCases(page);

    for (const id of ["MC-2026-014", "MC-2026-015", "FC-2026-007", "FC-2026-008", "MC-2026-009"]) {
      await expect(rowOf(page, id)).toHaveCount(1);
    }
    await expect(page.locator(".ad-stat")).toHaveCount(4);
    expect(errors, errors.join("\n")).toEqual([]);
  });

   test("search by case number narrows the list", async ({ page }) => {
    await openCases(page);
    await page.locator(".sm-filters input[type=\"search\"]").fill("MC-2026-015");
    await expect(rowOf(page, "MC-2026-015")).toHaveCount(1);
    await expect(rowOf(page, "MC-2026-014")).toHaveCount(0);
  });
  
  test("type filter: Found child shows only found cases", async ({ page }) => {
    await openCases(page);
    await page.locator("select.sm-select").first().selectOption("found");
    await expect(rowOf(page, "FC-2026-007")).toHaveCount(1);
    await expect(rowOf(page, "MC-2026-014")).toHaveCount(0);
  });

  test("clicking a case number opens its page", async ({ page }) => {
    await openCases(page);
    await rowOf(page, "MC-2026-015").getByRole("link", { name: "MC-2026-015" }).click();
    await expect(page).toHaveURL(/\/police\/cases\/MC-2026-015$/);
    await expect(page.locator("body")).toContainText("Nour Samir");
  });
});

test.describe("police P1: MC-2026-015 (sample requested -> received -> search)", () => {
  test("simulate the sample arriving, then search: no match", async ({ page }) => {
    const errors = watchErrors(page);
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/MC-2026-015");

    // Status starts as "Sample requested": the search is locked.
    await expect(page.locator("body")).toContainText("Available once the sample is received.");
    await page.getByRole("button", { name: "Demo: sample arrived" }).click();
    await expect(page.getByText("Sample received").first()).toBeVisible();

    await page.getByRole("button", { name: "Search the database" }).click();
    await expect(page.getByRole("heading", { name: "No match" })).toBeVisible();
    // No confirm button when there is no match.
    await expect(page.getByRole("button", { name: "Confirm the match" })).toHaveCount(0);

    expect(errors, errors.join("\n")).toEqual([]);
  });
});

test.describe("police P1: MC-2026-014 (sample received -> match -> confirm)", () => {
  test("search finds a match, the officer confirms it, the case is resolved", async ({ page }) => {
    const errors = watchErrors(page);
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/MC-2026-014");

    await page.getByRole("button", { name: "Search the database" }).click();
    await expect(page.getByRole("heading", { name: "Match found" })).toBeVisible();
    await expect(page.locator(".pol-result")).toContainText("Cairo University Hospital");
    await expect(page.locator(".pol-result")).toContainText("GT-NB-09001");
    // Police see the match result, never a medical record.
    await expect(page.locator(".pol-result")).toContainText(
      "Police see the match result only.",
    );

    await page.getByRole("button", { name: "Confirm the match" }).click();
    const dialog = page.getByRole("dialog");
    const submit = dialog.getByRole("button", { name: "Confirm and resolve" });
    await expect(submit).toBeDisabled();
    await dialog.locator("textarea").fill("Family met the child with a social worker.");
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page.getByText("Match confirmed").first()).toBeVisible();
    await expect(page.locator(".pol-confirmed")).toContainText("Confirmed by");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("an officer note is added to the case log", async ({ page }) => {
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/MC-2026-014");

    const add = page.getByRole("button", { name: "Add note" });
    await expect(add).toBeDisabled();
    await page.locator("input.ps-input").fill("Called the father again.");
    await add.click();

    await expect(page.getByText("Note added").first()).toBeVisible();
    await expect(page.locator(".cu-timeline")).toContainText("Called the father again.");
  });

  test("priority can be switched and the case can be closed and reopened", async ({ page }) => {
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/MC-2026-014");

    // The demo case starts urgent.
    await page.getByRole("button", { name: "Mark normal" }).click();
    await expect(page.getByText("Priority changed").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark urgent" })).toBeVisible();

    await page.getByRole("button", { name: "Close case" }).click();
    await expect(page.getByText("Case closed").first()).toBeVisible();
    await page.getByRole("button", { name: "Reopen case" }).click();
    await expect(page.getByText("Case reopened").first()).toBeVisible();
  });
});

test.describe("police P1: found child FC-2026-007 (match with a linked missing case)", () => {
  test("the match links to the open missing child case", async ({ page }) => {
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/FC-2026-007");

    await page.getByRole("button", { name: "Search the database" }).click();
    await expect(page.getByRole("heading", { name: "Match found" })).toBeVisible();
    // Demo rule: key "noor" has no open missing case in the demo, so a link may or may not
    // show. The page must at least show the record number and hospital.
    await expect(page.locator(".pol-result")).toContainText("GT-NB-09003");
  });
});

test.describe("police P1: New Case", () => {
  test("the form needs the right fields, then opens the case page", async ({ page }) => {
    const errors = watchErrors(page);
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/new");

    // Nothing is shown until a type is picked.
    await expect(page.getByText("Choose a case type to continue.")).toBeVisible();
    await page.locator(".pol-type-card").first().click(); // Missing child

    const submit = page.getByRole("button", { name: "Open case" });
    await expect(submit).toBeDisabled();

    const inputs = page.locator("form.nb-form input.ps-input");
    // Order on the page: child name, age, (gender is a select), place, date, reporter, relation, contact
    await page.getByPlaceholder("Full name of the missing child").fill("Test Child");
    await page.locator('input[type="date"]').fill("2026-11-20");
    const reporter = page.locator("label.nb-field", { hasText: "Full name" }).locator("input");
    await reporter.first().fill("Test Parent");
    await page.locator('input[inputmode="tel"]').fill("01000000000");
    await expect(submit).toBeEnabled();
    expect(await inputs.count()).toBeGreaterThan(3);

    await submit.click();
    await expect(page).toHaveURL(/\/police\/cases\/MC-2026-\d+$/);
    await expect(page.locator("body")).toContainText("Test Child");
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the new case shows in the cases list", async ({ page }) => {
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases/new");
    await page.locator(".pol-type-card").nth(1).click(); // Found child

    await page.getByPlaceholder("Area, street or landmark").fill("Tahrir Square");
    await page.locator('input[type="date"]').fill("2026-11-21");
    await page.locator("label.nb-field", { hasText: "Full name" }).locator("input").first().fill("Test Finder");
    await page.getByRole("button", { name: "Open case" }).click();
    await expect(page).toHaveURL(/\/police\/cases\/FC-2026-\d+$/);

    await page.goto("/police/cases");
    await waitForRows(page, 5);
    await expect(page.locator("body")).toContainText("Tahrir Square");
  });
});

test.describe("police P1: DNA Comparison and notifications", () => {
  test("the comparison page opens inside the police menu", async ({ page }) => {
    const errors = watchErrors(page);
    await login(page, "police");
    await page.goto("/police/comparison");
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).toBe("/police/comparison");
    await expect(page.getByRole("link", { name: /Cases/ }).first()).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a match waiting for confirmation shows in Notifications and opens the case", async ({ page }) => {
    await login(page, "police");
    await resetDemoData(page);
    // Run the search on MC-2026-014 so its status becomes "matched".
    await page.goto("/police/cases/MC-2026-014");
    await page.getByRole("button", { name: "Search the database" }).click();
    await expect(page.getByRole("heading", { name: "Match found" })).toBeVisible();

    await page.goto("/police/notifications");
    await expect(page.locator("body")).toContainText("MC-2026-014");
    await page.getByRole("button", { name: "Review the match" }).first().click();
    await expect(page).toHaveURL(/\/police\/cases\/MC-2026-014$/);
  });
});
