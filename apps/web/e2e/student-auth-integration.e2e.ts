import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("dedicated Student form rejects nonexistent credentials and links to recovery", async ({ page }) => {
  await page.goto("/sign-in?workspace=student");
  await page.getByRole("link", { name: "Open Student sign-in" }).click();
  await page.locator('input[type="email"]').fill(`missing-${randomUUID()}@example.com`);
  await page.locator('input[autocomplete="current-password"]').fill("SyntheticWrongPassword123!");
  const login = page.waitForResponse(r => r.url().endsWith("/auth/login"));
  await page.locator('button[type="submit"]').click();
  expect((await login).status()).toBe(401);
  await expect(page.getByText("Email hoặc mật khẩu không chính xác.", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/student\?auth=login$/);
  await page.getByRole("button", { name: "Quên mật khẩu?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("dedicated Student registration creates and verifies a real account then opens its workspace", async ({ page, request, baseURL }) => {
  test.setTimeout(120000);
  const email = `student-form-${randomUUID()}@example.com`, password = "SyntheticStudentPass123!";
  await page.goto("/student?auth=login");
  await page.getByRole("button", { name: "Đăng ký ngay" }).click();
  await page.locator('input[autocomplete="name"]').fill("Synthetic Student Form");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[autocomplete="new-password"]').nth(0).fill(password);
  await page.locator('input[autocomplete="new-password"]').nth(1).fill(password);
  await page.getByRole("checkbox").check();
  const registration = page.waitForResponse(r => r.url().endsWith("/auth/register"));
  await page.locator('button[type="submit"]').click();
  expect((await registration).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Đăng ký thành công!" })).toBeVisible();
  const mailpit = process.env.E2E_MAILPIT_URL || "http://localhost:8025";
  expect(["localhost", "127.0.0.1"]).toContain(new URL(mailpit).hostname);
  let fragment = "";
  await expect.poll(async () => {
    const payload = await (await request.get(`${mailpit}/api/v1/messages`)).json();
    for (const mail of payload.messages || []) {
      if (!(mail.To || []).some((to: { Address: string }) => to.Address === email)) continue;
      const detail = await (await request.get(`${mailpit}/api/v1/message/${mail.ID}`)).json();
      const link = (detail.Text as string).match(/https?:\/\/[^\s]+\/verify-email#token=[A-Za-z0-9_-]+/);
      if (link) { fragment = new URL(link[0]).hash; return true; }
    }
    return false;
  }, { timeout: 15000 }).toBe(true);
  await page.goto(`${baseURL}/verify-email${fragment}`);
  await expect(page.getByText("Your email has been verified. Sign in to continue.")).toBeVisible();
  await page.goto("/student?auth=login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Synthetic Student Form");
  await page.reload();
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Synthetic Student Form");
  await page.goto("/student?section=cvs");
  await expect(page.getByRole("heading", { name: "My CVs" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in\?workspace=STUDENT$/i);
  await page.goto("/student");
  await expect(page).toHaveURL(/\/sign-in\?workspace=student$/i);
});

test("dedicated Student form rejects Employer accounts and revokes its login cookie", async ({ page }) => {
  await page.goto("/student?auth=login");
  await page.locator('input[type="email"]').fill("recruiter.techcorp@careermatch.local");
  await page.locator('input[autocomplete="current-password"]').fill("Password123!");
  const logout = page.waitForResponse(r => r.url().endsWith("/auth/logout"));
  await page.locator('button[type="submit"]').click();
  expect((await logout).ok()).toBe(true);
  await expect(page).toHaveURL(/\/student\?auth=login$/);
  await page.goto("/student");
  await expect(page).toHaveURL(/\/sign-in\?workspace=student$/);
});
