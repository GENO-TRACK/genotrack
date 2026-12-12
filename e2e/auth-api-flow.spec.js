import { test, expect } from "@playwright/test";

test("signup, email verification, sign-in, and login verification use the API contract", async ({
  page,
}) => {
  const requests = [];

  await page.route("http://localhost:3000/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.postDataJSON();
    requests.push({ path, body });

    if (path === "/users/register") {
      await route.fulfill({
        json: {
          userId: "registration-user",
          status: "pending",
          isEmailVerified: false,
        },
      });
      return;
    }

    if (path === "/users/verify-registration-otp") {
      await route.fulfill({
        json: {
          userId: body.userId,
          status: "active",
          isEmailVerified: true,
        },
      });
      return;
    }

    if (path === "/users/login") {
      await route.fulfill({
        json: { userId: "login-user", status: "pending_verification" },
      });
      return;
    }

    if (path === "/users/verify-login-otp") {
      await route.fulfill({
        json: {
          accessToken: "test-access-token",
          tokenType: "Bearer",
          expiresIn: 900,
          user: {
            id: "login-user",
            fullName: "Omar Ahmed",
            email: "omar@example.com",
            role: "admin",
          },
        },
      });
      return;
    }

    if (path === "/admin/access-requests" && request.method() === "GET") {
      await route.fulfill({
        json: [
          {
            id: "request-user",
            fullName: "New Staff",
            email: "staff@example.com",
            phoneNumber: "01012345678",
            isEmailVerified: true,
            createdAt: "2026-01-01T12:00:00.000Z",
          },
        ],
      });
      return;
    }

    if (path === "/admin/access-requests/request-user/role") {
      await route.fulfill({
        json: {
          id: "request-user",
          role: body.role,
          hospitalRole: body.hospitalRole,
        },
      });
      return;
    }

    await route.fulfill({ status: 404, json: { message: "Not found" } });
  });

  await page.goto("/signup");
  await page.locator('[name="fullName"]').fill("Omar Ahmed");
  await page.locator('[name="nationalId"]').fill("H12345");
  await page.locator('[name="email"]').fill("omar@example.com");
  await page.locator('[name="phone"]').fill("01012345678");
  await page.locator('[name="password"]').fill("FAC-123456");
  await page.locator('button[type="submit"]').click();

  await expect(page.getByRole("alert")).toHaveText(
    "National ID must contain only digits.",
  );
  expect(requests).toHaveLength(0);

  await page.locator('[name="nationalId"]').fill("12345678901234");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/otp$/);
  expect(requests[0]).toEqual({
    path: "/users/register",
    body: {
      fullName: "Omar Ahmed",
      nationalId: "12345678901234",
      email: "omar@example.com",
      phoneNumber: "01012345678",
      password: "FAC-123456",
    },
  });

  await page.locator(".otp-inputs input").nth(0).fill("1");
  await page.locator(".otp-inputs input").nth(1).fill("2");
  await page.locator(".otp-inputs input").nth(2).fill("3");
  await page.locator(".otp-inputs input").nth(3).fill("4");
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/login$/);
  expect(requests[1]).toEqual({
    path: "/users/verify-registration-otp",
    body: { userId: "registration-user", otp: "1234" },
  });

  await page.locator('[name="nationalId"]').fill("12345678901234");
  await page.locator('[name="factoryNumber"]').fill("FAC-123456");
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/otp$/);
  expect(requests[2]).toEqual({
    path: "/users/login",
    body: { nationalId: "12345678901234", password: "FAC-123456" },
  });

  await page.locator(".otp-inputs input").nth(0).fill("5");
  await page.locator(".otp-inputs input").nth(1).fill("6");
  await page.locator(".otp-inputs input").nth(2).fill("7");
  await page.locator(".otp-inputs input").nth(3).fill("8");
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/admin\/profile$/);
  expect(requests[3]).toEqual({
    path: "/users/verify-login-otp",
    body: { userId: "login-user", otp: "5678" },
  });
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("genotrack_access_token")))
    .toBe("test-access-token");

  await page.getByRole("link", { name: "Access Requests" }).last().click();
  await expect(page.getByText("New Staff")).toBeVisible();
  await page.locator(".access-request-controls select").nth(0).selectOption("hospital_staff");
  await page.locator(".access-request-controls select").nth(1).selectOption("geneticist");
  await page.getByRole("button", { name: "Assign role" }).click();
  await expect(page.getByText("Role assigned. The account can now sign in.")).toBeVisible();
  expect(requests[requests.length - 1]).toEqual({
    path: "/admin/access-requests/request-user/role",
    body: { role: "hospital_staff", hospitalRole: "geneticist" },
  });
});
