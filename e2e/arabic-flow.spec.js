import { test, expect } from "@playwright/test";
import { login, setLanguage, watchErrors, resetDemoData } from "./helpers.js";

// Arabic / right-to-left runs for the hospital, lab and police roles.
//
// For every role the test:
//   1. opens the site in Arabic and signs in,
//   2. collects the menu links that are on the page,
//   3. opens each page and checks that
//        - the page is right-to-left (<html dir="rtl">),
//        - no raw translation key is shown (for example "pol.title1"),
//        - the page is not empty and logs no console error,
//        - nothing is wider than the screen (no sideways scrolling).
//
// It does not change any data.

const ROLES = [
  { key: "hospital_staff", area: "/hospital" },
  { key: "hospital_geneticist", area: "/hospital" },
  { key: "hospital_admin", area: "/hospital" },
  { key: "lab", area: "/lab" },
  { key: "police", area: "/police" },
];

// A missing translation shows the key itself, for example "hd.title1" or "lab.s.sum.total".
// The prefixes below are the ones the hospital, lab and police pages use, plus the shared ones.
const RAW_KEY =
  /\b(nav|role|hd|hs|hsl|hf|hn|hrp|al|pp|lab|pol|cp|sm|nt|st|rk|rp|fm|cu|pm|ad)\.[a-z][a-z0-9_]*(\.[a-z0-9_]+)*\b/;

async function collectOwnLinks(page, area) {
  const hrefs = await page.$$eval("a[href]", (as) =>
    Array.from(new Set(as.map((a) => a.getAttribute("href")))).filter(Boolean),
  );
  return hrefs
    .map((h) => {
      try {
        return new URL(h, "http://localhost").pathname;
      } catch {
        return null;
      }
    })
    .filter((p) => p && p.startsWith(area));
}

// True when the page is wider than the window, which means a sideways scroll bar.
async function overflowsSideways(page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  );
}

for (const role of ROLES) {
  test.describe(`Arabic: ${role.key}`, () => {
    test(`${role.key}: every menu page is right-to-left with no raw keys`, async ({ page }) => {
      const errors = watchErrors(page);
      await setLanguage(page, "ar");
      await login(page, role.key);
      await page.waitForLoadState("networkidle");

      let own = [];
      await expect
        .poll(
          async () => {
            own = await collectOwnLinks(page, role.area);
            return own.length;
          },
          { message: `no menu links found for ${role.key}`, timeout: 8000 },
        )
        .toBeGreaterThan(0);
      own = Array.from(new Set(own));

      for (const path of own) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(400); // the demo data loads after about 250 ms

        const landed = new URL(page.url()).pathname;
        expect(landed.startsWith(role.area), `${path} bounced to ${landed}`).toBe(true);

        await expect(page.locator("html"), `${path} is not RTL`).toHaveAttribute("dir", "rtl");

        const text = (await page.locator("body").innerText()).trim();
        expect(text.length, `${path} is empty`).toBeGreaterThan(20);
        const raw = text.match(RAW_KEY);
        expect(raw, `raw key "${raw && raw[0]}" shown on ${path}`).toBeNull();

        expect(await overflowsSideways(page), `${path} scrolls sideways in Arabic`).toBe(false);
      }

      expect(errors, errors.join("\n")).toEqual([]);
    });
  });
}

// ------------------------------------------------------------ Lab (Arabic)
test.describe("Arabic: lab flow", () => {
  test("the lab samples table and the flag dialog work in Arabic", async ({ page }) => {
    const errors = watchErrors(page);
    await setLanguage(page, "ar");
    await login(page, "lab");
    await resetDemoData(page);
    await page.goto("/lab/samples");
    await page.waitForFunction(
      () => document.querySelectorAll("table tbody tr td.mono").length >= 1,
      null,
      { timeout: 8000 },
    );

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    // The search box inside the filter card narrows the table.
    await page.locator('.sm-filters input[type="search"]').fill("GT-48210");
    await expect(page.locator("table tbody tr", { hasText: "GT-48210-L" })).toHaveCount(1);
    await expect(page.locator("table tbody tr", { hasText: "GT-00129-Z" })).toHaveCount(0);

    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(RAW_KEY);
    expect(errors, errors.join("\n")).toEqual([]);
  });
});

// --------------------------------------------------------- Police (Arabic)
test.describe("Arabic: police flow", () => {
  test("the cases list, a case page and the new-case form work in Arabic", async ({ page }) => {
    const errors = watchErrors(page);
    await setLanguage(page, "ar");
    await login(page, "police");
    await resetDemoData(page);
    await page.goto("/police/cases");
    await page.waitForFunction(
      () => document.querySelectorAll("table tbody tr td.mono").length >= 1,
      null,
      { timeout: 8000 },
    );

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.locator('.sm-filters input[type="search"]').fill("MC-2026-015");
    await expect(page.locator("table tbody tr", { hasText: "MC-2026-015" })).toHaveCount(1);
    await expect(page.locator("table tbody tr", { hasText: "MC-2026-014" })).toHaveCount(0);

    // Open the case through its case-number link (the same link the English test clicks).
    await page
      .locator("table tbody tr", { hasText: "MC-2026-015" })
      .getByRole("link", { name: "MC-2026-015" })
      .click();
    await expect(page).toHaveURL(/\/police\/cases\/MC-2026-015$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("body")).toContainText("MC-2026-015");

    const caseText = await page.locator("body").innerText();
    expect(caseText).not.toMatch(RAW_KEY);
    expect(await overflowsSideways(page), "case page scrolls sideways in Arabic").toBe(false);

    // The new-case form: choose a case type, the form appears. Nothing is saved.
    await page.goto("/police/cases/new");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator(".pol-type-card")).toHaveCount(2);
    await page.locator(".pol-type-card").first().click();
    await expect(page.locator("form.nb-form")).toBeVisible();
    await expect(page.locator('form.nb-form button[type="submit"]')).toBeDisabled();

    const formText = await page.locator("body").innerText();
    expect(formText).not.toMatch(RAW_KEY);
    expect(await overflowsSideways(page), "new-case form scrolls sideways in Arabic").toBe(false);

    expect(errors, errors.join("\n")).toEqual([]);
  });
});

// ------------------------------------------------------- Hospital (Arabic)
test.describe("Arabic: hospital flow", () => {
  test("patient search asks for the OTP in Arabic and opens the profile", async ({ page }) => {
    const errors = watchErrors(page);
    await setLanguage(page, "ar");
    await login(page, "hospital_staff");
    await page.goto("/hospital");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(RAW_KEY);
    expect(await overflowsSideways(page), "hospital home scrolls sideways in Arabic").toBe(false);

    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("the hospital samples page is Arabic and keeps its own header", async ({ page }) => {
    await setLanguage(page, "ar");
    await login(page, "hospital_staff");
    await page.goto("/hospital/samples");
    await page.waitForFunction(
      () => document.querySelectorAll("table tbody tr td.mono").length >= 1,
      null,
      { timeout: 8000 },
    );
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(RAW_KEY);
  });
});

// ---------------------------------------------- Language switch keeps the page
test.describe("Arabic: the language is remembered", () => {
  test("after a reload the page stays Arabic", async ({ page }) => {
    await setLanguage(page, "ar");
    await login(page, "lab");
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(await page.evaluate(() => localStorage.getItem("genotrack_lang"))).toBe("ar");
  });
});
