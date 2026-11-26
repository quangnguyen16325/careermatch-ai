import { test, expect } from "@playwright/test";

test("unsaving across the 10-to-9 boundary refills the first saved-jobs page", async ({ page }) => {
  let jobs = Array.from({ length: 10 }, (_, i) => ({
    id: `saved-${i}`, title: `Saved job ${i + 1}`, description: "Synthetic saved job",
    location: "Local", workMode: "REMOTE", employmentType: "FULL_TIME", experienceLevel: null,
    company: { name: "Synthetic company", location: "Local" }, category: null, skills: [],
    savedAt: "2026-11-25T00:00:00Z",
  }));
  let listRequests = 0;
  await page.route("**/api/v1/saved-jobs?*", async route => {
    listRequests++;
    const p = Number(new URL(route.request().url()).searchParams.get("page") || 1);
    await route.fulfill({ json: { data: jobs.slice((p - 1) * 9, p * 9),
      meta: { page: p, pageSize: 9, total: jobs.length, totalPages: Math.ceil(jobs.length / 9) } } });
  });
  await page.route("**/api/v1/saved-jobs/**", async route => {
    const parts = new URL(route.request().url()).pathname.split("/");
    if (route.request().method() === "DELETE") {
      jobs = jobs.filter(job => job.id !== parts.at(-1));
      await route.fulfill({ json: { success: true, message: "Removed" } });
    } else await route.fulfill({ json: { isSaved: true } });
  });
  await page.goto("/sign-in?workspace=student");
  await page.getByLabel("Email address", { exact: true }).fill("student.alex@careermatch.local");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await page.goto("/student?section=saved-jobs");
  await expect(page.getByRole("heading", { name: "Saved job 9", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved job 10", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Remove saved job", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "Saved job 10", exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(9);
  expect(listRequests).toBeGreaterThan(1);
});

test("Student saves a real published job, reloads its saved list and removes it", async ({ page }) => {
  await page.goto("/sign-in?workspace=student");
  await page.getByLabel("Email address", { exact: true }).fill("student.alex@careermatch.local");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await page.goto("/student?section=jobs");
  await page.getByRole("link", { name: "View job", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "About the role" })).toBeVisible();
  const title = await page.getByRole("heading", { level: 3 }).first().innerText();
  const remove = page.getByRole("button", { name: "Remove saved job", exact: true });
  await expect(page.getByRole("button", { name: /^(Save job|Remove saved job)$/ })).toBeEnabled();
  if (await remove.count()) await remove.click();
  await page.getByRole("button", { name: "Save job", exact: true }).click();
  await expect(remove).toBeVisible();
  await page.goto("/student?section=saved-jobs");
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.reload();
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Remove saved job", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(0);
});
