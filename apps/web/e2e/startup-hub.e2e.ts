import { expect, test, type Page } from "@playwright/test";

// All API traffic in these tests is intercepted; no backend records are created.
const studentId = "22222222-2222-5222-8222-222222222222";
const role = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Frontend Developer",
  description: null,
  slots: 1,
  skills: [],
};
const project = {
  tagline: "Build together",
  description: "A student project",
  domain: "Tech",
  stage: "IDEA",
  status: "RECRUITING",
  founder: { fullName: "Founder" },
  isMember: false,
  memberCount: 1,
  bestFitScore: 0,
  roles: [role],
};

async function mockStartupApis(page: Page, cvs: "empty" | "available" | "error" = "empty", longNames = false) {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  const displayRole = longNames ? { ...role, title: "LongRole".repeat(35) } : role;
  let joinAttempts = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    let data: unknown = { data: [] };
    if (path.endsWith("/auth/refresh")) {
      data = { accessToken: "test", tokenType: "Bearer", expiresIn: 3600 };
    } else if (path.endsWith("/auth/me")) {
      data = { role: "STUDENT" };
    } else if (path.endsWith("/students/me/cvs")) {
      if (cvs === "error") {
        await route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE" } });
        return;
      }
      const items = cvs === "available" ? [{ id: "cv-1", originalName: "resume.pdf" }] : [];
      data = { items, page: 1, pageSize: 20, total: items.length };
    } else if (path.endsWith("/startups/projects/my")) {
      data = { data: [{ id: "my-project", title: longNames ? "LongProject".repeat(30) : "My own project", stage: "IDEA", domain: "Tech", status: "RECRUITING", roles: [displayRole], requests: [] }] };
    } else if (path.endsWith("/startups/projects") && request.method() === "GET") {
      data = {
        data: [
          { ...project, id: "own", title: "Hidden own project", isFounder: true },
          { ...project, id: "other", title: longNames ? "LongProject".repeat(30) : "Other project", roles: [displayRole], isFounder: false },
        ],
        meta: { total: 2, page: 1, pageSize: 12, totalPages: 1 },
      };
    } else if (path.endsWith("/startups/teammates")) {
      data = { data: [{ studentId, fullName: "Teammate", headline: null, skills: [], fitScore: null }] };
    } else if (path.endsWith("/startups/projects/other/requests") && request.method() === "POST") {
      writes.push({ path, body: request.postDataJSON() });
      if (++joinAttempts === 1) {
        await route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE", message: "Try again later" } });
        return;
      }
      data = { id: "request" };
    } else if (path.endsWith("/startups/projects/my-project/invitations") && request.method() === "POST") {
      writes.push({ path, body: request.postDataJSON() });
      data = { id: "invite" };
    } else if (path.endsWith("/startups/availability/me")) {
      data = { isOpen: false, desiredRoles: [], commitmentHoursPerWeek: null, pitch: null };
    } else if (path.includes("/notifications")) {
      data = { data: [], meta: { total: 0, page: 1, pageSize: 10, totalPages: 0 }, unreadCount: 0 };
    }
    await route.fulfill({ status: 200, json: data });
  });
  return writes;
}

test.use({ viewport: { width: 390, height: 844 } });

test("explore hides the founder's project and join dialog retains input on failure", async ({ page }) => {
  const writes = await mockStartupApis(page);
  await page.goto("/student?section=startup-hub");
  await expect(page.getByText("Other project", { exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("Hidden own project", { exact: true })).toHaveCount(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.getByRole("button", { name: /^(Apply|Xin tham gia)$/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const message = dialog.getByLabel(/Message to founder|Lời nhắn cho người sáng lập/);
  await message.fill("Hello team");
  const submit = dialog.getByRole("button", { name: /Send Join Request|Gửi yêu cầu tham gia/ });
  await submit.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(message).toHaveValue("Hello team");
  await submit.click();
  await expect(dialog).toBeHidden();
  expect(writes).toHaveLength(2);
  expect(writes[1].body).toMatchObject({ roleId: role.id, message: "Hello team" });
});

for (const cvs of ["available", "error"] as const) {
  test(`join dialog remains usable when CV list is ${cvs}`, async ({ page }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (error) => pageErrors.push(error));
    await mockStartupApis(page, cvs);
    await page.goto("/student?section=startup-hub");
    await expect(page.getByText("Other project", { exact: true })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /^(Apply|Xin tham gia)$/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    if (cvs === "available") {
      await expect(dialog.getByRole("option", { name: "resume.pdf" })).toHaveCount(1);
    } else {
      await expect(dialog.getByRole("button", { name: /Retry loading CVs|Thử tải lại CV/ })).toBeVisible();
    }
    await expect(dialog.getByRole("button", { name: /Send Join Request|Gửi yêu cầu tham gia/ })).toBeEnabled();
    expect(pageErrors).toEqual([]);
  });
}

test("inviting a teammate sends the selected role and UUID v5", async ({ page }) => {
  const writes = await mockStartupApis(page);
  await page.goto("/student?section=startup-hub");
  await page.getByRole("button", { name: /Find Teammates|Tìm đồng đội/ }).click();
  await expect(page.getByText("Teammate", { exact: true })).toBeVisible();
  await page.locator("select").filter({ hasText: /My own project/ }).selectOption(role.id);
  await page.getByRole("button", { name: /Invite as|Mời vào vị trí/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /Invitation sent|Đã gửi lời mời/ })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    path: "/api/v1/startups/projects/my-project/invitations",
    body: { studentId, roleId: role.id },
  });
});

test("long project and role names stay within mobile, tablet and desktop viewports", async ({ page }) => {
  await mockStartupApis(page, "empty", true);
  await page.goto("/student?section=startup-hub");
  await expect(page.getByText("LongProject".repeat(30), { exact: true })).toBeVisible({ timeout: 15000 });
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  await page.getByRole("button", { name: /Find Teammates|Tìm đồng đội/ }).click();
  await page.locator("select").filter({ hasText: "LongProject" }).selectOption(role.id);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const button = page.getByRole("button", { name: /Invite as|Mời vào vị trí/ });
    await expect(button).toBeVisible();
    expect(await button.evaluate((el) => el.getBoundingClientRect().right <= document.documentElement.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});
