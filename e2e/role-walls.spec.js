import { test, expect } from "@playwright/test";
import { login, watchErrors, CREDENTIALS } from "./helpers.js";

// Each role must be pushed back to its own area when it types another role's URL.
const AREAS = ["/admin", "/hospital", "/lab", "/police"];

const ROLES = [
  { key: "admin", area: "/admin" },
  { key: "hospital_staff", area: "/hospital" },
  { key: "hospital_geneticist", area: "/hospital" },
  { key: "hospital_admin", area: "/hospital" },
  { key: "lab", area: "/lab" },
  { key: "police", area: "/police" },
];

// Collect the in-area links that are on the page right now.
async function collectOwnLinks(page, area) {
  const hrefs = await page.$$eval("a[href]", (as) =>
    Array.from(new Set(as.map((a) => a.getAttribute("href")))).filter(Boolean)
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

for (const role of ROLES) {
  test.describe(`role wall: ${role.key}`, () => {
    for (const other of AREAS.filter((a) => a !== role.area)) {
      test(`${role.key} cannot open ${other}`, async ({ page }) => {
        await login(page, role.key);
        await page.goto(other);
        await page.waitForLoadState("networkidle");
        const path = new URL(page.url()).pathname;
        expect(path.startsWith(other), `${role.key} reached ${path}`).toBe(false);
        expect(path.startsWith(role.area) || path === "/login").toBe(true);
      });
    }

    test(`${role.key}: every menu link opens without errors`, async ({ page }) => {
      const errors = watchErrors(page);
      await login(page, role.key);
      await page.waitForLoadState("networkidle");

      // Wait until at least one in-area link is drawn, then read them all.
      let own = [];
      await expect
        .poll(
          async () => {
            own = await collectOwnLinks(page, role.area);
            return own.length;
          },
          {
            message:
              `no <a href="${role.area}..."> links found after login. ` +
              `The sidebar probably navigates with buttons/onClick instead of links.`,
            timeout: 8000,
          }
        )
        .toBeGreaterThan(0);

      own = Array.from(new Set(own));

      for (const path of own) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const landed = new URL(page.url()).pathname;
        expect(landed.startsWith(role.area), `${path} bounced to ${landed}`).toBe(true);
        // A page that rendered nothing at all is a failure.
        const text = (await page.locator("body").innerText()).trim();
        expect(text.length, `${path} is empty`).toBeGreaterThan(20);
      }

      expect(errors, errors.join("\n")).toEqual([]);
    });
  });
}

test("signed-out visitor is sent to /login", async ({ page }) => {
  for (const area of AREAS) {
    await page.goto(area);
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).toBe("/login");
  }
});

// Keeps CREDENTIALS referenced so a missing export fails loudly here.
test("credentials are filled in", async () => {
  for (const [key, c] of Object.entries(CREDENTIALS)) {
    expect(c.id, `${key} id`).not.toMatch(/DEMO_ID/);
    expect(c.password, `${key} password`).not.toMatch(/DEMO_PASSWORD/);
  }
});
