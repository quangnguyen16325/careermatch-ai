import { expect, test, type Page } from "@playwright/test";

const accounts = {
  employer: { email: "recruiter.techcorp@careermatch.local", password: "Password123!" },
  admin: { email: "admin@careermatch.local", password: "Password123!" },
};

async function submitSignIn(
  page: Page,
  account: (typeof accounts)[keyof typeof accounts],
) {
  await page.getByLabel("Email address", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("sign-in checks backend role, signs out and protects the workspace", async ({ page }) => {
  await page.goto("/sign-in.html?workspace=admin");
  await submitSignIn(page, accounts.employer);
  await expect(page.getByRole("alert")).toContainText(
    "This account does not have access to the requested workspace.",
  );
  await expect(page).toHaveURL(/\/sign-in\.html\?workspace=admin$/);

  await page.goto("/sign-in.html?workspace=admin");
  await submitSignIn(page, accounts.admin);
  await expect(page).toHaveURL(/\/admin\.html$/);

  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in\.html\?workspace=ADMIN$/);

  await page.goto("/admin.html");
  await expect(page).toHaveURL(/\/sign-in\.html\?workspace=admin$/);
});
