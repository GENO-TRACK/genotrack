import { test, expect } from "@playwright/test";
import { login } from "./helpers.js";

test("local sign-up, OTP verification, role assignment, and sign-in use no API", async ({
  page,
}) => {
  const apiRequests = [];
  page.on("request", (request) => {
    if (request.url().includes("localhost:3000")) {
      apiRequests.push(request.url());
    }
  });

  await page.goto("/signup");
  await page.evaluate(() =>
    sessionStorage.removeItem("genotrack_local_demo_accounts"),
  );
  await page.locator('[name="fullName"]').fill("Local Test Account");
  await page.locator('[name="nationalId"]').fill("22222222222222");
  await page.locator('[name="email"]').fill("local-test@genotrack.local");
  await page.locator('[name="phone"]').fill("01011112222");
  await page.locator('[name="password"]').fill("LocalDemoPass!234");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/otp$/);

  const digits = page.locator(".otp-inputs input");
  for (const [index, digit] of [..."1234"].entries()) {
    await digits.nth(index).fill(digit);
  }
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/login$/);

  await login(page, "admin");
  await page.goto("/admin/access-requests");
  const request = page.locator(".access-request");
  await expect(request).toHaveCount(1);
  await expect(request).toContainText("Local Test Account");
  await request.locator("select").nth(0).selectOption("hospital_staff");
  await request.locator("select").nth(1).selectOption("geneticist");
  await request.locator(".sm-add").click();
  await expect(page.locator(".access-request")).toHaveCount(0);

  await page.goto("/login");
  await page.locator('[name="nationalId"]').fill("22222222222222");
  await page.locator('[name="factoryNumber"]').fill("LocalDemoPass!234");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/otp$/);

  const loginDigits = page.locator(".otp-inputs input");
  for (const [index, digit] of [..."1234"].entries()) {
    await loginDigits.nth(index).fill(digit);
  }
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/hospital\/profile$/);

  expect(apiRequests).toEqual([]);
});
