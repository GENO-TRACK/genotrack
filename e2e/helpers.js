// Shared helpers for the local demo-mode end-to-end tests.
import { DEMO_ACCOUNTS, DEMO_OTP } from "../src/auth/demoAccounts.js";

const accountByRole = {
  admin: "admin",
  hospital_staff: "hospitalStaff",
  hospital_geneticist: "geneticist",
  hospital_admin: "hospitalAdmin",
  lab: "labTechnician",
  police: "policeInvestigator",
};

export const CREDENTIALS = Object.fromEntries(
  Object.entries(accountByRole).map(([key, demoRole]) => {
    const account = DEMO_ACCOUNTS.find((item) => item.demoRole === demoRole);
    const home =
      account.role === "hospital_staff"
        ? "/hospital/profile"
        : account.role === "admin"
          ? "/admin/profile"
          : account.role === "lab_technician"
            ? "/lab/profile"
            : "/police/profile";

    return [
      key,
      {
        id: account.nationalId,
        password: account.password,
        home,
      },
    ];
  }),
);

export async function setLanguage(page, lang) {
  await page.addInitScript((l) => {
    localStorage.setItem("genotrack_lang", l);
  }, lang);
}

export async function login(page, roleKey) {
  const c = CREDENTIALS[roleKey];
  if (!c) throw new Error(`Unknown demo login role: ${roleKey}`);

  await page.goto("/login");
  await page.evaluate(() => {
    localStorage.removeItem("genotrack_user");
    localStorage.removeItem("genotrack_access_token");
  });
  await page.locator('input[name="nationalId"]').fill(c.id);
  await page.locator('input[name="factoryNumber"]').fill(c.password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/otp$/);

  const digits = page.locator(".otp-inputs input");
  for (const [index, digit] of [...DEMO_OTP].entries()) {
    await digits.nth(index).fill(digit);
  }
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname.startsWith(c.home), { timeout: 10_000 });
}

// Collect console errors and uncaught page errors so a test can assert there are none.
export function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

export async function waitForRows(page, minRows = 1) {
  await page.waitForFunction(
    (n) => document.querySelectorAll("table tbody tr td.mono").length >= n,
    minRows,
    { timeout: 8000 },
  );
}

export async function resetDemoData(page) {
  await page.evaluate(() => {
    [
      "genotrack_lab_state",
      "genotrack_lab_notif_state",
      "genotrack_police_cases",
      "genotrack_police_notif_state",
    ].forEach((k) => localStorage.removeItem(k));
  });
}
