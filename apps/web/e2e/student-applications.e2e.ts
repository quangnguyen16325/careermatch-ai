import { test, expect, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/sign-in?workspace=student");
  await page.getByLabel("Email address", { exact: true }).fill("student.baole@careermatch.local");
  await page.getByLabel("Password", { exact: true }).fill("Password123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Bao Le");
}

test("Student applies to a real published job and confirms withdrawal after reload", { tag: "@smoke" }, async ({ page }) => {
  await signIn(page);
  const selected = await page.evaluate(async () => {
    const session = await (await fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" })).json();
    const headers = { Authorization: `Bearer ${session.accessToken}` };
    const apps = await (await fetch("/api/v1/applications/my?pageSize=50", { headers })).json();
    const jobs = await (await fetch("/api/v1/jobs?pageSize=100")).json();
    return jobs.data.find((job: { id: string }) => !apps.data.some((app: { jobId: string }) => app.jobId === job.id));
  });
  expect(selected).toBeTruthy();
  await page.goto(`/student?section=jobs&jobId=${selected.id}`);
  const group = page.getByRole("group", { name: `${selected.title} application`, exact: true });
  await group.getByRole("button", { name: `Apply for ${selected.title}`, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit application", exact: true }).click();
  await expect(group.getByText("Submitted", { exact: true })).toBeVisible();
  await page.reload();
  await expect(group.getByText("Submitted", { exact: true })).toBeVisible();
  await group.getByRole("button", { name: "Withdraw application", exact: true }).click();
  await page.getByRole("button", { name: "Keep application", exact: true }).click();
  await expect(group.getByText("Submitted", { exact: true })).toBeVisible();
  await group.getByRole("button", { name: "Withdraw application", exact: true }).click();
  await page.getByRole("button", { name: "Confirm withdrawal", exact: true }).click();
  await expect(group.getByText("Withdrawn", { exact: true })).toBeVisible();
  await page.goto("/student?section=applications");
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: selected.title, exact: true }) });
  await expect(card).toBeVisible();
  await expect(card.getByRole("button", { name: "Withdraw application" })).toHaveCount(0);
});

test("a delayed reconciliation snapshot cannot erase another successful application", async ({ page }) => {
  await signIn(page);
  const jobs = ["race-a", "race-b"].map(id => ({ id, title: id, description: "Synthetic role", location: null, workMode: "REMOTE", employmentType: "FULL_TIME", experienceLevel: null, skills: [], company: { name: "Synthetic company", location: null }, category: null }));
  await page.route("**/api/v1/jobs?*", route => route.fulfill({ json: { data: jobs, meta: { page: 1, pageSize: 9, total: 2, totalPages: 1 } } }));
  let reads = 0;
  let releaseRefresh!: () => void, refreshStarted!: () => void;
  const refreshGate = new Promise<void>(resolve => { releaseRefresh = resolve; });
  const refreshEntered = new Promise<void>(resolve => { refreshStarted = resolve; });
  await page.route("**/api/v1/applications/my?*", async route => {
    if (++reads > 1) { refreshStarted(); await refreshGate; }
    await route.fulfill({ json: { data: [], meta: { page: 1, pageSize: 50, total: 0, totalPages: 0 } } });
  });
  let releaseA!: () => void, releaseB!: () => void;
  const aGate = new Promise<void>(resolve => { releaseA = resolve; });
  const bGate = new Promise<void>(resolve => { releaseB = resolve; });
  await page.route("**/api/v1/jobs/race-a/apply", async route => {
    await aGate;
    await route.fulfill({ status: 503, json: { code: "INTERNAL_ERROR" } });
  });
  await page.route("**/api/v1/jobs/race-b/apply", async route => {
    await bGate;
    await route.fulfill({ json: { id: "application-b", jobId: "race-b", status: "SUBMITTED", submittedAt: "2026-11-26T00:00:00Z", job: jobs[1] } });
  });
  await page.goto("/student?section=jobs");
  const a = page.getByRole("group", { name: "race-a application", exact: true });
  const b = page.getByRole("group", { name: "race-b application", exact: true });
  await a.getByRole("button", { name: "Apply for race-a", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit application", exact: true }).click();
  await b.getByRole("button", { name: "Apply for race-b", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Submit application", exact: true }).click();
  releaseA(); await refreshEntered;
  releaseB();
  await expect(b.getByText("Submitted", { exact: true })).toBeVisible();
  releaseRefresh();
  await expect(a.getByRole("alert")).toContainText("could not be reloaded");
  await expect(b.getByText("Submitted", { exact: true })).toBeVisible();
  await expect(b.getByRole("button", { name: "Apply for race-b", exact: true })).toHaveCount(0);
});
