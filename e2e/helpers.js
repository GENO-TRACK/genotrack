// Shared helpers for the GenoTrack end-to-end tests.
//
// >>> KEEP YOUR REAL DEMO IDs AND PASSWORDS IN CREDENTIALS BELOW. <<<
// (Copy the values from your current helpers.js into this block.)

export const CREDENTIALS = {
  admin: { id: "3050", password: "123", home: "/admin" },
  hospital_staff: { id: "H1", password: "123", home: "/hospital" },
  hospital_geneticist: { id: "HG1", password: "123", home: "/hospital" },
  hospital_admin: { id: "HA1", password: "123", home: "/hospital" },
  lab: { id: "L1", password: "123", home: "/lab" },
  police: { id: "P1", password: "123", home: "/police" },
};

// How the Login page is found. Change these if your inputs differ.
export const SELECTORS = {
  id: 'input[type="text"], input[type="email"], input[name="id"], input[name="username"]',
  password: 'input[type="password"]',
  submit: 'button[type="submit"]',
};

// The app stores the language under "genotrack_lang" ("en" or "ar").
// Call this BEFORE login() so the first page already opens in that language.
export async function setLanguage(page, lang) {
  await page.addInitScript((l) => {
    try {
      localStorage.setItem("genotrack_lang", l);
    } catch (e) {
      /* ignore */
    }
  }, lang);
}

export async function login(page, roleKey) {
  const c = CREDENTIALS[roleKey];
  await page.goto("/login");
  await page.locator(SELECTORS.id).first().fill(c.id);
  await page.locator(SELECTORS.password).first().fill(c.password);
  await page.locator(SELECTORS.submit).first().click();
  // After sign-in the app redirects into the role's own area.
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

// Wait until the table has drawn at least one row (the demo data loads after ~250 ms).
export async function waitForRows(page, minRows = 1) {
  await page.waitForFunction(
    (n) => document.querySelectorAll("table tbody tr td.mono").length >= n,
    minRows,
    { timeout: 8000 },
  );
}

// The demo data lives in localStorage. Wipe the keys the lab and police flows change,
// so every test starts from the same demo state. Call it right after login().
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
