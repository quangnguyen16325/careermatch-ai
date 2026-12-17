import { test, expect, type Page } from "@playwright/test";

const accounts = {
  student: "student.alex@careermatch.local",
  employer: "recruiter.techcorp@careermatch.local",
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

async function api(page: Page, token: string, path: string, method = "GET", body?: object) {
  return page.evaluate(
    async ({ token, path, method, body }) => {
      const response = await fetch(`/api/v1${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    { token, path, method, body },
  );
}

test("notifications inbox endpoint returns unread counts and paginated items", async ({ page }) => {
  const token = await login(page, "student");

  // Verify unread count endpoint
  const unreadRes = await api(page, token, "/notifications/unread-count");
  expect(unreadRes.status).toBe(200);
  expect(unreadRes.body).toHaveProperty("unreadCount");
  expect(typeof unreadRes.body.unreadCount).toBe("number");

  // Verify notification list endpoint
  const listRes = await api(page, token, "/notifications?page=1&limit=10");
  expect(listRes.status).toBe(200);
  expect(listRes.body).toHaveProperty("items");
  expect(Array.isArray(listRes.body.items)).toBe(true);
  expect(listRes.body).toHaveProperty("unreadCount");
});

test("Student notification route remains usable after an inbox API failure", async ({ page }) => {
  await login(page, "student");
  // Exercise manual HTTP recovery while the live transport is offline.
  await page.routeWebSocket("**/socket.io/**", socket => socket.close());
  let shouldFail = true;
  await page.route("**/api/v1/notifications*", async (route) => {
    const url = new URL(route.request().url());
    if (shouldFail && url.pathname === "/api/v1/notifications") {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          code: "SERVICE_UNAVAILABLE",
          message: "Notifications are temporarily unavailable.",
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto("/student?section=notifications");
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();

  shouldFail = false;
  await page.unroute("**/api/v1/notifications*");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("notification inbox is unavailable to a non-Student workspace", async ({ page }) => {
  await login(page, "employer");
  await page.goto("/student?section=notifications");
  await expect(page.getByRole("heading", { name: "Access not permitted" })).toBeVisible();
});

test("mark-all preserves a newer unread delivery and updates pagination", async ({ page }) => {
  await login(page, "student");
  const createdAt = "2026-11-01T12:00:00Z";
  const notification = (id: number, readAt: string | null) => ({
    id: String(id), userId: "student", title: `Update ${id}`,
    body: "Job update", type: "JOB_RECOMMENDATION", data: null, createdAt, readAt,
  });
  let items = Array.from({ length: 20 }, (_, index) => notification(index, null));
  await page.route("**/api/v1/notifications?*", async route => {
    const current = Number(new URL(route.request().url()).searchParams.get("page"));
    await route.fulfill({ json: {
      items: items.slice((current - 1) * 20, current * 20), total: items.length,
      page: current, limit: 20, totalPages: Math.ceil(items.length / 20),
      unreadCount: items.filter(item => !item.readAt).length,
    } });
  });
  await page.route("**/api/v1/notifications/read-all", async route => {
    items = [notification(20, null), ...items.map(item => ({ ...item, readAt: createdAt }))];
    await route.fulfill({ json: { updatedCount: 20 } });
  });
  await page.goto("/student?section=notifications");
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("article", { name: "Notification: Update 20, unread" })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("article", { name: "Notification: Update 19, read" })).toBeVisible();
});
