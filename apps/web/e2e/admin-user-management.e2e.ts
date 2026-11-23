import { expect, test, type Page } from "@playwright/test";

async function loginAsAdmin(page: Page) {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@careermatch.local", password: "Password123!" }),
    });
    if (!response.ok) throw new Error(`Admin login failed: ${response.status}`);
    return response.json() as Promise<{ accessToken: string }>;
  });
  expect(result.accessToken).toBeTruthy();
}

test("Admin users search, details and status actions use API responses", async ({ page }) => {
  const accountId = "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62";
  let status: "ACTIVE" | "SUSPENDED" = "ACTIVE";
  const baseUser = {
    id: accountId,
    email: "avery@example.test",
    role: "EMPLOYER",
    emailVerified: true,
    createdAt: "2026-11-24T00:00:00.000Z",
    updatedAt: "2026-11-24T00:00:00.000Z",
    student: null,
    employer: { fullName: "Avery Nguyen", position: "Recruiter", company: { id: "a1000000-0000-4000-8000-000000000001", name: "Northstar Labs", website: null } },
  };

  await loginAsAdmin(page);
  await page.route("**/api/v1/admin/users**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "PATCH") {
      const body = request.postDataJSON() as { status: "ACTIVE" | "SUSPENDED" };
      status = body.status;
      await route.fulfill({ json: { id: accountId, email: baseUser.email, role: "EMPLOYER", status, updatedAt: new Date().toISOString() } });
      return;
    }
    if (url.pathname.endsWith(`/${accountId}`)) {
      await route.fulfill({ json: { ...baseUser, status, auditLogs: [{ id: "audit-1", actorId: null, action: "USER_STATUS_UPDATED", entity: "User", entityId: accountId, metadata: null, createdAt: baseUser.updatedAt }] } });
      return;
    }
    const search = url.searchParams.get("search")?.toLowerCase() ?? "";
    const role = url.searchParams.get("role");
    const statusFilter = url.searchParams.get("status");
    const matches = (!search || `${baseUser.email} Avery Nguyen Northstar Labs`.toLowerCase().includes(search)) &&
      (!role || role === "EMPLOYER") && (!statusFilter || statusFilter === status);
    await route.fulfill({ json: { items: matches ? [{ ...baseUser, status }] : [], total: matches ? 1 : 0, page: Number(url.searchParams.get("page") ?? 1), limit: 20, totalPages: 1 } });
  });

  await page.goto("/admin.html");
  const sections = page.getByRole("group", { name: "Admin sections" });
  await sections.getByRole("button", { name: "Users", exact: true }).click();
  await expect(page.getByRole("heading", { name: "User management", exact: true })).toBeVisible();
  await expect(page.getByText("Northstar Labs", { exact: true })).toBeVisible();

  const searchRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith("/admin/users") && url.searchParams.get("search") === "avery";
  });
  await page.getByRole("searchbox", { name: "Search accounts by name or email" }).fill("avery");
  expect(new URL((await searchRequest).url()).searchParams.get("limit")).toBe("20");
  await page.getByLabel("Filter accounts by role").selectOption("Employer");
  await expect(page.getByText("Northstar Labs", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "View details", exact: true }).click();
  const details = page.getByRole("dialog", { name: "Avery Nguyen" });
  await expect(details.getByText("Northstar Labs", { exact: true })).toBeVisible();
  await expect(details.getByText("Recent account activity", { exact: true })).toBeVisible();
  await details.getByRole("button", { name: "Close details" }).click();

  const lockResponse = page.waitForResponse((response) => response.url().endsWith(`/admin/users/${accountId}/status`) && response.request().method() === "PATCH");
  await page.getByRole("button", { name: "Lock account Northstar Labs" }).click();
  const lockDialog = page.getByRole("alertdialog");
  await lockDialog.getByLabel(/Reason/).fill("E2E policy review");
  await lockDialog.getByRole("button", { name: "Lock account", exact: true }).click();
  await lockResponse;
  await expect(page.getByRole("status").getByText(/locked successfully/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Unlock account Northstar Labs" })).toBeVisible();

  await page.getByRole("button", { name: "Unlock account Northstar Labs" }).click();
  const unlockDialog = page.getByRole("alertdialog");
  await unlockDialog.getByLabel(/Reason/).fill("E2E review completed");
  const unlockResponse = page.waitForResponse((response) => response.url().endsWith(`/admin/users/${accountId}/status`) && response.request().method() === "PATCH");
  await unlockDialog.getByRole("button", { name: "Unlock account", exact: true }).click();
  await unlockResponse;
  await expect(page.getByRole("status").getByText(/unlocked successfully/)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
