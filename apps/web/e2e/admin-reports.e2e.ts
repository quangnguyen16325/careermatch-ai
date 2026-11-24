import { expect, test, type Page, type Route } from "@playwright/test";

const reportId = "a8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62";
const reporterId = "b8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62";
const targetId = "c8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62";

function report(status = "OPEN") {
  return {
    id: reportId,
    reporterId,
    targetType: "JOB",
    targetId,
    reason: "Misleading role details",
    status,
    createdAt: "2026-11-24T12:00:00.000Z",
    resolvedAt: ["RESOLVED", "DISMISSED"].includes(status)
      ? "2026-11-24T13:00:00.000Z"
      : null,
  };
}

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

async function openReports(page: Page) {
  await page.goto("/admin.html");
  await page
    .getByRole("group", { name: "Admin sections" })
    .getByRole("button", { name: "Reports", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Reports", exact: true }),
  ).toBeVisible();
}

async function mockReportsApi(
  page: Page,
  handler: (route: Route) => Promise<void>,
) {
  await page.route("**/api/v1/admin/reports**", handler);
}

test("Admin reports uses API list/detail/status responses and keeps decisions server-confirmed", async ({
  page,
}) => {
  let status = "OPEN";
  const methods: string[] = [];
  await loginAsAdmin(page);
  await mockReportsApi(page, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    methods.push(`${request.method()} ${url.pathname}`);
    if (request.method() === "PATCH") {
      const body = request.postDataJSON() as {
        status: string;
        resolutionNotes?: string;
      };
      status = body.status;
      expect(request.headers().authorization).toMatch(/^Bearer /);
      await route.fulfill({ json: report(status) });
      return;
    }
    if (url.pathname.endsWith(`/${reportId}`)) {
      await route.fulfill({ json: report(status) });
      return;
    }
    await route.fulfill({
      json: {
        items: [report(status)],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      },
    });
  });

  await openReports(page);
  await expect(
    page.getByRole("columnheader", { name: "Report ID" }),
  ).toBeVisible();
  await expect(
    page.getByText(reporterId, { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Reporter profiles and target labels are not included/),
  ).toBeVisible();

  await page.getByRole("button", { name: `View report ${reportId}` }).click();
  const detail = page.getByRole("dialog", { name: targetId });
  await expect(detail.getByText("Reporter ID", { exact: true })).toBeVisible();
  await expect(detail.getByText("Target ID", { exact: true })).toBeVisible();
  await expect(
    detail.getByText("The report API does not return separate detail text."),
  ).toBeVisible();

  await detail
    .getByRole("button", { name: "Set Reviewing", exact: true })
    .click();
  const confirm = page.getByRole("alertdialog");
  await confirm
    .getByLabel("Audit notes (optional)")
    .fill("Checked by trust team");
  const patchResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/admin/reports/${reportId}/status`) &&
      response.request().method() === "PATCH",
  );
  await confirm
    .getByRole("button", { name: "Set Reviewing", exact: true })
    .click();
  await expect((await patchResponse).ok()).toBe(true);
  await expect(
    detail.getByText("Reviewing", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("status")
      .getByText("Report status saved as Reviewing by the server."),
  ).toBeVisible();
  expect(methods.some((entry) => entry.startsWith("PATCH "))).toBe(true);
});

test("Admin reports sends server filters and pagination and scopes text search to the loaded page", async ({
  page,
}) => {
  const secondReport = {
    ...report(),
    id: "d8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
    targetId: "e8b8b5c2-ec47-40fb-b9fd-57c3b7a4ce62",
    reason: "Duplicate listing",
  };
  await loginAsAdmin(page);
  await mockReportsApi(page, async (route) => {
    const url = new URL(route.request().url());
    if (
      route.request().method() !== "GET" ||
      !url.pathname.endsWith("/admin/reports")
    ) {
      await route.fulfill({ status: 404, json: { code: "REPORT_NOT_FOUND" } });
      return;
    }
    const currentPage = Number(url.searchParams.get("page") ?? 1);
    const filtered =
      url.searchParams.get("status") === "RESOLVED" ||
      url.searchParams.get("targetType") === "COMPANY";
    const matchingStatus =
      url.searchParams.get("status") === "REVIEWING" ? "REVIEWING" : "OPEN";
    const currentRecord =
      currentPage === 1
        ? { ...report(matchingStatus) }
        : { ...secondReport, status: matchingStatus };
    await route.fulfill({
      json: {
        items: filtered ? [] : [currentRecord],
        total: filtered ? 0 : 21,
        page: currentPage,
        limit: 20,
        totalPages: filtered ? 1 : 2,
      },
    });
  });

  await openReports(page);
  await expect(page.getByText(/21 matching reports total/)).toBeVisible();
  const statusFilterRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      request.method() === "GET" &&
      url.pathname.endsWith("/admin/reports") &&
      url.searchParams.get("status") === "REVIEWING"
    );
  });
  await page.getByLabel("Status").selectOption("Reviewing");
  const filteredRequest = await statusFilterRequest;
  expect(new URL(filteredRequest.url()).searchParams.get("status")).toBe(
    "REVIEWING",
  );
  await expect(
    page.getByText("Misleading role details", { exact: true }),
  ).toBeVisible();

  const secondPageRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      request.method() === "GET" &&
      url.pathname.endsWith("/admin/reports") &&
      url.searchParams.get("page") === "2"
    );
  });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  expect(
    new URL((await secondPageRequest).url()).searchParams.get("page"),
  ).toBe("2");
  await expect(
    page.getByText("Duplicate listing", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Search current report page" })
    .fill("not-on-this-page");
  await expect(
    page.getByRole("heading", { name: "No matching reports on this page" }),
  ).toBeVisible();

  const targetTypeRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return (
      request.method() === "GET" &&
      url.pathname.endsWith("/admin/reports") &&
      url.searchParams.get("targetType") === "COMPANY"
    );
  });
  await page.getByLabel("Report type").selectOption("COMPANY");
  expect(
    new URL((await targetTypeRequest).url()).searchParams.get("targetType"),
  ).toBe("COMPANY");
  await expect(
    page.getByRole("heading", { name: "No matching reports on this page" }),
  ).toBeVisible();
  await expect(page.getByText(/search or reset filters/)).toBeVisible();
});
