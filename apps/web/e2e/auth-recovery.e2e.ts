import { expect, test } from "@playwright/test";

const token = "a".repeat(43);

test("password recovery and verification pages show generic API acknowledgements", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/forgot-password", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "person@example.com",
    });
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({
        message: "If eligible, password reset instructions will be sent.",
      }),
    });
  });
  await page.route("**/api/v1/auth/resend-verification", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "person@example.com",
    });
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({
        message: "If eligible, verification instructions will be sent.",
      }),
    });
  });

  await page.goto("/forgot-password.html");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("person@example.com");
  await page
    .getByRole("button", { name: "Send reset link", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("not email delivery");

  await page.goto("/resend-verification.html");
  await page
    .getByLabel("Email address", { exact: true })
    .fill("person@example.com");
  await page
    .getByRole("button", { name: "Send verification link", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("not email delivery");
});

test("account tokens are removed from URLs before verification and password reset", async ({
  page,
}) => {
  let verificationPayload: unknown;
  let resetPayload: unknown;
  await page.route("**/api/v1/auth/verify-email", async (route) => {
    verificationPayload = route.request().postDataJSON();
    await route.fulfill({ status: 204 });
  });
  await page.route("**/api/v1/auth/reset-password", async (route) => {
    resetPayload = route.request().postDataJSON();
    await route.fulfill({ status: 204 });
  });

  await page.goto(`/verify-email.html#token=${token}`);
  await expect(page).toHaveURL(/\/verify-email\.html$/);
  await expect(page.getByRole("status")).toContainText(
    "Your email has been verified.",
  );
  expect(verificationPayload).toEqual({ token });
  await expect
    .poll(() =>
      page.evaluate(() => [localStorage.length, sessionStorage.length]),
    )
    .toEqual([0, 0]);

  await page.goto(`/reset-password.html#token=${token}`);
  await expect(page).toHaveURL(/\/reset-password\.html$/);
  await page
    .getByLabel("New password", { exact: true })
    .fill("new-password-123");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("new-password-123");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Your password has been reset.",
  );
  expect(resetPayload).toEqual({ token, newPassword: "new-password-123" });
  await expect
    .poll(() =>
      page.evaluate(() => [localStorage.length, sessionStorage.length]),
    )
    .toEqual([0, 0]);
  await expect(page).not.toHaveURL(new RegExp(token));
});
