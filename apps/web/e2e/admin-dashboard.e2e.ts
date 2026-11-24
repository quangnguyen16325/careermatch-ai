import { expect, test, type Page, type Route } from "@playwright/test";

const metrics = {
  users: {
    total: 48,
    active: 39,
    suspended: 2,
    pending: 7,
    byRole: { STUDENT: 33, EMPLOYER: 13, ADMIN: 2 },
  },
  companies: { total: 9, verified: 6, pending: 2, rejected: 1 },
  jobs: { total: 14, published: 8, pendingApproval: 3, rejected: 3 },
  applications: {
    total: 22,
    byStatus: {
      SUBMITTED: 7,
      REVIEWING: 5,
      SHORTLISTED: 3,
      INTERVIEW: 2,
      ACCEPTED: 3,
      REJECTED: 2,
    },
  },
  reports: { total: 5, open: 2, reviewing: 1, resolved: 1, dismissed: 1 },
  recentActivities: [
    {
      id: "audit-1",
      actorId: "admin-id",
      action: "REPORT_STATUS_UPDATED",
      entity: "Report",
      entityId: "report-id",
      metadata: { previousStatus: "OPEN", newStatus: "RESOLVED" },
      createdAt: "2026-11-24T12:00:00.000Z",
      actor: {
        id: "admin-id",
        email: "admin@careermatch.local",
        role: "ADMIN",
      },
    },
  ],
};

async function loginAsAdmin(page: Page) {
  await page.goto("/");
  await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@careermatch.local",
        password: "Password123!",
      }),
    });
    if (!response.ok) throw new Error(`Admin login failed: ${response.status}`);
  });
}

async function mockMetrics(
  page: Page,
  handler: (route: Route) => Promise<void>,
) {
  await page.route("**/api/v1/admin/dashboard/metrics", handler);
}

test("Admin dashboard displays live metrics and navigates to management sections", async ({
  page,
}) => {
  let authorization = "";
  await loginAsAdmin(page);
  await mockMetrics(page, async (route) => {
    authorization = route.request().headers().authorization ?? "";
    await route.fulfill({ json: metrics });
  });

  await page.goto("/admin.html");
  await expect(
    page.getByRole("heading", { name: "Admin dashboard" }),
  ).toBeVisible();
  const kpis = page.getByRole("region", { name: "Platform statistics" });
  await expect(kpis.getByRole("button", { name: /Total users/ })).toContainText(
    "48",
  );
  await expect(
    kpis.getByRole("button", { name: /Pending verification/ }),
  ).toContainText("2");
  await expect(
    kpis.getByRole("button", { name: /Published jobs/ }),
  ).toContainText("8");
  await expect(
    kpis.getByRole("button", { name: /Open reports/ }),
  ).toContainText("2");
  await expect(
    page.getByText("Report status updated", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("admin@careermatch.local", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Preview data", { exact: true })).toHaveCount(0);
  expect(authorization).toMatch(/^Bearer /);

  await page.getByRole("button", { name: "Open report triage" }).click();
  await expect(
    page
      .getByRole("group", { name: "Admin sections" })
      .getByRole("button", { name: "Reports", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Admin dashboard offers retry after metrics API failure", async ({
  page,
}) => {
  let requests = 0;
  await loginAsAdmin(page);
  await mockMetrics(page, async (route) => {
    requests += 1;
    if (requests === 1) {
      await route.fulfill({
        status: 503,
        json: { message: "private server detail" },
      });
      return;
    }
    await route.fulfill({ json: metrics });
  });

  await page.goto("/admin.html");
  await expect(page.getByRole("alert")).toContainText(
    "Platform metrics could not be loaded",
  );
  await expect(
    page.getByText("private server detail", { exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Platform statistics" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Total users/ })).toContainText(
    "48",
  );
  expect(requests).toBe(2);
});
