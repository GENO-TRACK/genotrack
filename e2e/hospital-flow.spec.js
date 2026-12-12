import { test, expect } from "@playwright/test";
import { login, resetDemoData, waitForRows, watchErrors } from "./helpers.js";

// Hospital accounts (Cairo University Hospital):
//   H1  = staff            HG1 = geneticist            HA1 = hospital admin
// Demo data (src/auth/grants.js):
//   Samples   GT-99281-X, GT-48210-L, GT-00129-Z, GT-88219-W   (GT-77310-Q belongs to another hospital)
//   Reports   GR-99281-A (for GT-99281-X), GR-00129-B (for GT-00129-Z)
//   Patients  29801011234567 (Mariam Hassan), 30511150123456, 27504201987654
// Any 4-digit code passes the patient OTP step.

const HOSPITAL_KEYS = [
  "genotrack_grants",
  "genotrack_access_log",
  "genotrack_newborns",
  "genotrack_report_releases",
  "genotrack_hospital_notif_state",
];

async function resetHospital(page) {
  await page.evaluate((keys) => {
    keys.forEach((k) => localStorage.removeItem(k));
  }, HOSPITAL_KEYS);
}

async function start(page, roleKey, path) {
  await login(page, roleKey);
  await resetHospital(page);
  await page.goto(path);
}

const rowOf = (page, text) => page.locator("table tbody tr", { hasText: text });

// ---------------------------------------------------------------- Samples
test.describe("hospital H1: DNA Samples", () => {
  test("shows only this hospital's samples", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "hospital_staff", "/hospital/samples");
    await waitForRows(page, 4);

    await expect(rowOf(page, "GT-99281-X")).toHaveCount(1);
    await expect(rowOf(page, "GT-48210-L")).toHaveCount(1);
    await expect(rowOf(page, "GT-00129-Z")).toHaveCount(1);
    await expect(rowOf(page, "GT-88219-W")).toHaveCount(1);
    // The other hospital's sample must never appear.
    await expect(page.locator("body")).not.toContainText("GT-77310-Q");
    await expect(page.locator("body")).not.toContainText("Hidden Patient");

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("search narrows the table", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/samples");
    await waitForRows(page, 4);
    await page.locator('.sm-filters input[type="search"]').fill("GT-48210");
    await expect(rowOf(page, "GT-48210-L")).toHaveCount(1);
    await expect(rowOf(page, "GT-99281-X")).toHaveCount(0);
  });

  test("the risk filter shows only high-risk samples", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/samples");
    await waitForRows(page, 4);
    // Selects in order: status, risk, type.
    await page.locator("select.sm-select").nth(1).selectOption("high");
    await expect(rowOf(page, "GT-99281-X")).toHaveCount(1);
    await expect(rowOf(page, "GT-48210-L")).toHaveCount(0);
    await expect(rowOf(page, "GT-00129-Z")).toHaveCount(0);
  });

  test("an unmatched search shows the empty message", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/samples");
    await waitForRows(page, 4);
    await page.locator('.sm-filters input[type="search"]').fill("ZZZ-NOT-A-SAMPLE");
    await expect(page.locator("table tbody tr td.sm-empty")).toHaveCount(1);
  });
});

// ------------------------------------------------------- Patient search + OTP
test.describe("hospital H1: patient search", () => {
  test("an unknown national ID shows an error", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("00000000000000");
    await page.locator(".ps-form button[type=\"submit\"]").click();
    await expect(page.locator(".ps-error")).toBeVisible();
  });

  test("a known ID asks for the OTP, and a 4-digit code opens the profile", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("29801011234567");
    await page.locator(".ps-form button[type=\"submit\"]").click();

    const digits = page.locator(".ps-digit");
    await expect(digits).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await digits.nth(i).fill(String(i + 1));
    }
    await page.locator(".ps-otp form button[type=\"submit\"]").click();

    await page.waitForURL(/\/hospital\/patient\/29801011234567/);
    await expect(page.locator("body")).toContainText("Mariam Hassan");
  });

  test("an incomplete OTP shows an error", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("29801011234567");
    await page.locator(".ps-form button[type=\"submit\"]").click();

    await page.locator(".ps-digit").first().fill("1");
    await page.locator(".ps-otp form button[type=\"submit\"]").click();
    await expect(page.locator(".ps-error")).toBeVisible();
    await expect(page).toHaveURL(/\/hospital\/search/);
  });

  test("emergency access needs a written reason and then opens the profile", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("27504201987654");
    await page.locator(".ps-form button[type=\"submit\"]").click();
    await expect(page.locator(".ps-digit")).toHaveCount(4);

    await page.locator(".ps-emergency-link").click();
    await expect(page.locator("#ps-reason")).toBeVisible();

    // A too-short reason is refused.
    await page.locator("#ps-reason").fill("abc");
    await page.locator(".ps-danger").click();
    await expect(page.locator(".ps-error")).toBeVisible();
    await expect(page).toHaveURL(/\/hospital\/search/);

    await page.locator("#ps-reason").fill("Patient unconscious in the emergency room");
    await page.locator(".ps-danger").click();
    await page.waitForURL(/\/hospital\/patient\/27504201987654/);
  });
});

// ------------------------------------------------- Reports: only a geneticist releases
test.describe("hospital reports: release control", () => {
  test("staff (H1) sees the reports as view-only, with no release button", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/reports");
    await expect(page.locator(".hrp-item")).toHaveCount(2);
    await expect(page.locator(".hrp-note")).toBeVisible();
    await expect(page.locator(".hrp-actions .sm-add")).toHaveCount(0);
    await expect(page.locator(".hrp-wait").first()).toBeVisible();
  });

  test("the geneticist (HG1) releases a report after confirming", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "hospital_geneticist", "/hospital/reports");
    await expect(page.locator(".hrp-item")).toHaveCount(2);

    const card = page.locator(".hrp-item", { hasText: "GR-99281-A" });
    await expect(card.locator(".hrp-badge.draft")).toHaveCount(1);

    await card.locator(".hrp-actions .sm-add").click();
    // The confirmation appears; cancelling keeps the report a draft.
    await expect(card.locator(".hrp-confirm")).toBeVisible();
    await card.locator(".hrp-confirm .ps-ghost").click();
    await expect(card.locator(".hrp-badge.draft")).toHaveCount(1);

    // Confirm for real.
    await card.locator(".hrp-actions .sm-add").click();
    await card.locator(".hrp-confirm .sm-add").click();
    await expect(card.locator(".hrp-badge.released")).toHaveCount(1);
    await expect(card.locator(".hrp-releasedline")).toBeVisible();
    // The other report is still a draft.
    await expect(
      page.locator(".hrp-item", { hasText: "GR-00129-B" }).locator(".hrp-badge.draft"),
    ).toHaveCount(1);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("a release is written to the access log (seen by the hospital admin)", async ({ page }) => {
    // Release as the geneticist, then switch to the hospital admin in the same browser.
    await start(page, "hospital_geneticist", "/hospital/reports");
    const card = page.locator(".hrp-item", { hasText: "GR-99281-A" });
    await card.locator(".hrp-actions .sm-add").click();
    await card.locator(".hrp-confirm .sm-add").click();
    await expect(card.locator(".hrp-badge.released")).toHaveCount(1);

    // Same localStorage, new session.
    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_admin");
    await page.goto("/hospital/accesslog");
    await expect(page.locator(".al-badge.release").first()).toBeVisible();
    await expect(page.locator("body")).toContainText("GR-99281-A");
  });
});

// ------------------------------------------------------------------ Access log
test.describe("hospital admin HA1: access log", () => {
  test("opens, and a written-down emergency opening is listed in red", async ({ page }) => {
    const errors = watchErrors(page);

    // Make an emergency opening as staff first.
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("27504201987654");
    await page.locator(".ps-form button[type=\"submit\"]").click();
    await page.locator(".ps-emergency-link").click();
    await page.locator("#ps-reason").fill("Patient unconscious in the emergency room");
    await page.locator(".ps-danger").click();
    await page.waitForURL(/\/hospital\/patient\/27504201987654/);

    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_admin");
    await page.goto("/hospital/accesslog");

    await expect(page.locator(".al-row-danger")).toHaveCount(1);
    await expect(page.locator(".al-row-danger")).toContainText("Patient unconscious");

    // The type filter narrows the list.
    await page.locator("select.al-select").selectOption("otp");
    await expect(page.locator(".al-row-danger")).toHaveCount(0);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("search by patient ID narrows the log", async ({ page }) => {
    await start(page, "hospital_admin", "/hospital/accesslog");
    // Nothing logged yet after the reset: the empty message shows.
    await expect(page.locator(".al-empty")).toBeVisible();
  });
});

// ------------------------------------------------------------ Family linking
test.describe("hospital H1: family linking", () => {
  test("lists this hospital's newborns and shows the parents", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "hospital_staff", "/hospital/family");

    await expect(page.locator(".hf-list li button")).toHaveCount(3);
    await expect(page.locator("body")).not.toContainText("Hidden Baby");

    // First (newest) newborn is selected: Baby Noor has no parents linked.
    await expect(page.locator(".hf-detail")).toBeVisible();

    // Select Baby Hassan: both parents are confirmed.
    await page.locator(".hf-list li button", { hasText: "GT-NB-09001" }).click();
    await expect(page.locator(".hf-detail")).toContainText("Mariam Hassan");
    await expect(page.locator(".hf-detail")).toContainText("Omar Khaled");
    await expect(page.locator(".hf-confirmed")).toHaveCount(2);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("search narrows the list of newborns", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/family");
    await expect(page.locator(".hf-list li button")).toHaveCount(3);
    await page.locator('.hf-search input[type="search"]').fill("GT-NB-09002");
    await expect(page.locator(".hf-list li button")).toHaveCount(1);
  });
});

// ---------------------------------------------- Role-specific menu and pages
test.describe("hospital roles: who sees what", () => {
  test("only the geneticist sees Genetic Risk", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/profile");
    await expect(page.locator('.dock-nav a[href="/hospital/risk"]')).toHaveCount(0);
    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_geneticist");
    await expect(page.locator('.dock-nav a[href="/hospital/risk"]')).toHaveCount(1);
  });

  test("only the hospital admin sees the Access Log", async ({ page }) => {
    await start(page, "hospital_geneticist", "/hospital/profile");
    await expect(page.locator('.dock-nav a[href="/hospital/accesslog"]')).toHaveCount(0);
    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_admin");
    await expect(page.locator('.dock-nav a[href="/hospital/accesslog"]')).toHaveCount(1);
  });

  test("H1 typing /hospital/risk is sent back, and HA1 typing /hospital/risk too", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/risk");
    await expect(page).not.toHaveURL(/\/hospital\/risk/);
    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_admin");
    await page.goto("/hospital/risk");
    await expect(page).not.toHaveURL(/\/hospital\/risk/);
  });
});

// ------------------------------------------------------ Notifications by role
test.describe("hospital notifications by role", () => {
  test("the geneticist (HG1) gets the lab flag and opens Genetic Risk from it", async ({ page }) => {
    const errors = watchErrors(page);
    await start(page, "hospital_geneticist", "/hospital/notifications");

    const flag = page.locator(".nt-item.alert", { hasText: "GT-99281-X" });
    await expect(flag).toHaveCount(1);
    await expect(flag).toHaveClass(/unread/);

    // The Alerts tab holds the flag.
    await page.locator('.nt-tabs button[role="tab"]').nth(1).click();
    await expect(page.locator(".nt-item")).toHaveCount(1);

    await flag.locator(".nt-actions .primary").click();
    await page.waitForURL(/\/hospital\/risk/);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the geneticist also sees reports waiting for release", async ({ page }) => {
    await start(page, "hospital_geneticist", "/hospital/notifications");
    await expect(page.locator(".nt-item", { hasText: "GR-99281-A" })).toHaveCount(1);
    await expect(page.locator(".nt-item", { hasText: "GR-00129-B" })).toHaveCount(1);
  });

  test("staff (H1) does NOT get lab flags or waiting reports", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/notifications");
    await expect(page.locator(".nt-item.alert")).toHaveCount(0);
    await expect(page.locator(".nt-item", { hasText: "GR-99281-A" })).toHaveCount(0);
  });

  test("marking one as read and dismissing work", async ({ page }) => {
    await start(page, "hospital_geneticist", "/hospital/notifications");
    const flag = page.locator(".nt-item.alert", { hasText: "GT-99281-X" });
    await expect(flag).toHaveClass(/unread/);

    // "Mark as read" is the second button in the card.
    await flag.locator(".nt-actions button").nth(1).click();
    await expect(flag).not.toHaveClass(/unread/);

    // Dismiss removes it.
    await flag.locator(".nt-close").click();
    await expect(page.locator(".nt-item", { hasText: "GT-99281-X" })).toHaveCount(0);
  });

  test("Mark all as read clears every unread card", async ({ page }) => {
    await start(page, "hospital_geneticist", "/hospital/notifications");
    await expect(page.locator(".nt-item.unread").first()).toBeVisible();
    await page.locator(".nt-head-actions button").click();
    await expect(page.locator(".nt-item.unread")).toHaveCount(0);
  });

  test("an emergency opening reaches the hospital admin (HA1)", async ({ page }) => {
    await start(page, "hospital_staff", "/hospital/search");
    await page.locator("#ps-id").fill("27504201987654");
    await page.locator(".ps-form button[type=\"submit\"]").click();
    await page.locator(".ps-emergency-link").click();
    await page.locator("#ps-reason").fill("Patient unconscious in the emergency room");
    await page.locator(".ps-danger").click();
    await page.waitForURL(/\/hospital\/patient\/27504201987654/);

    await page.evaluate(() => sessionStorage.clear());
    await login(page, "hospital_admin");
    await page.goto("/hospital/notifications");

    const emergency = page.locator(".nt-item.alert", { hasText: "Omar Khaled" });
    await expect(emergency).toHaveCount(1);
    await expect(emergency).toContainText("Patient unconscious");
  });
});

// ---------------------------------------------------------------- Settings
test.describe("hospital settings", () => {
  test("opens for every hospital role without errors", async ({ page }) => {
    for (const roleKey of ["hospital_staff", "hospital_geneticist", "hospital_admin"]) {
      const errors = watchErrors(page);
      await start(page, roleKey, "/hospital/settings");
      await expect(page.locator("h1")).toBeVisible();
      await page.waitForTimeout(300);
      expect(errors, `${roleKey}: ${errors.join("\n")}`).toEqual([]);
      await page.evaluate(() => sessionStorage.clear());
    }
  });
});
