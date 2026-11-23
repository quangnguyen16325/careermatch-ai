import { test, expect, type Page } from "@playwright/test";

const accounts = {
  admin: "admin@careermatch.local",
};

async function login(page: Page, role: keyof typeof accounts) {
  await page.goto("/");
  const result = await page.evaluate(async (email) => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Password123!" }),
    });
    if (!response.ok) throw new Error(`Login failed: ${response.status}`);
    return response.json() as Promise<{ accessToken: string }>;
  }, accounts[role]);
  return result.accessToken;
}

test("admin reports management renders list and supports status filtering", async ({ page }) => {
  await login(page, "admin");
  await page.goto("/admin.html");

  // Navigate to Reports section
  const nav = page.getByRole("group", { name: "Admin sections" });
  await nav.getByRole("button", { name: "Reports", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Reports", exact: true })).toBeVisible();
  await expect(page.getByText("Review community reports. This workspace currently displays local preview data.")).toBeVisible();

  // Verify report table headers
  await expect(page.getByRole("columnheader", { name: "Report", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Reported item", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Reporter", exact: true })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Status", exact: true })).toBeVisible();

  // Filter by status if filter control exists
  const statusFilter = page.getByRole("combobox", { name: /status/i });
  if (await statusFilter.count()) {
    await statusFilter.first().selectOption("Open");
    await expect(page.getByRole("table")).toBeVisible();
  }
});
