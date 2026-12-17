import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

// These identities and files are synthetic. Run only on the disposable seeded
// stack required by playwright.config.ts, never on a shared deployment.
test("homepage actions reach role-aware sign-in and public jobs", { tag: "@smoke" }, async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in to your account" }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("link", { name: "Build your profile" }).click();
  await expect(page).toHaveURL(/\/sign-in\?workspace=student/i);
  await page.goto("/");
  await page.getByRole("link", { name: "Post a role" }).click();
  await expect(page).toHaveURL(/\/sign-in\?workspace=employer/i);
  await page.goto("/");
  await page.getByRole("link", { name: "Browse jobs" }).click();
  await expect(
    page.getByRole("heading", { name: "Find your next opportunity" }),
  ).toBeVisible();
});

test("public jobs support details, filters, empty state and connection recovery", async ({
  page,
}) => {
  await page.goto("/jobs");
  await expect(
    page.getByRole("link", { name: "View job" }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "View job" }).first().click();
  await expect(
    page.getByRole("heading", { name: "About the role" }),
  ).toBeVisible();
  await expect(
    page.getByText("· Required", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to jobs" }).click();
  await page.getByLabel("Keywords").fill("no-match-" + randomUUID());
  await page.getByRole("button", { name: "Search jobs" }).click();
  await expect(
    page.getByRole("heading", { name: "No jobs match these filters" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(
    page.getByRole("link", { name: "View job" }).first(),
  ).toBeVisible();
  await page.route("**/api/v1/jobs?*", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("could not be loaded");
  await page.unroute("**/api/v1/jobs?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("link", { name: "View job" }).first(),
  ).toBeVisible();
});

test("Student registers, verifies email, saves profile, analyzes a private CV and signs out", async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(120000);
  const email = `homepage-${randomUUID()}@example.com`,
    password = "SyntheticBrowserPass123!";
  await page.goto("/register?role=STUDENT");
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Synthetic Student Journey");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Verify your email" }),
  ).toBeVisible();
  let fragment = "";
  const mailpit = process.env.E2E_MAILPIT_URL || "http://localhost:8025";
  expect(["localhost", "127.0.0.1"]).toContain(new URL(mailpit).hostname);
  await expect
    .poll(
      async () => {
        const payload = await (
          await request.get(`${mailpit}/api/v1/messages`)
        ).json();
        for (const mail of payload.messages || []) {
          if (
            !(mail.To || []).some(
              (to: { Address: string }) => to.Address === email,
            )
          )
            continue;
          const detail = await (
            await request.get(`${mailpit}/api/v1/message/${mail.ID}`)
          ).json();
          const url = (detail.Text as string).match(
            /https?:\/\/[^\s]+\/verify-email#token=[A-Za-z0-9_-]+/,
          );
          if (url) {
            fragment = new URL(url[0]).hash;
            return true;
          }
        }
        return false;
      },
      { timeout: 15000 },
    )
    .toBe(true);
  await page.goto(`${baseURL}/verify-email${fragment}`);
  await expect(
    page.getByText("Your email has been verified. Sign in to continue."),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/token=/);
  await page.goto("/");
  await page.getByRole("link", { name: "Build your profile" }).click();
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue(
    "Synthetic Student Journey",
  );
  await page.setViewportSize({ width: 375, height: 812 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/student-profile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page
    .getByLabel("Headline", { exact: true })
    .fill("Backend developer internship");
  await page.getByRole("button", { name: "Add education" }).click();
  await page.getByLabel("School / institution").fill("Synthetic University");
  await page.getByLabel("Degree / qualification").fill("Bachelor");
  await page.getByLabel("Major / field of study").fill("Computer Science");
  await page.getByLabel("Education start date").fill("2022-09-01");
  await page.getByRole("button", { name: "Add experience" }).click();
  await page.getByLabel("Company", { exact: true }).fill("Synthetic Labs");
  await page.getByLabel("Position", { exact: true }).fill("Software Intern");
  await page.getByLabel("Experience start date").fill("2024-06-01");
  await page.getByRole("button", { name: "Add project" }).click();
  await page.getByLabel("Project name").fill("Career Explorer");
  await page.getByLabel("Project description").fill("A job discovery project.");
  await page
    .getByLabel("Project URL")
    .fill("https://example.com/career-explorer");
  await page.getByLabel("Graduation year").fill("2026");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Profile saved." })).toContainText("Profile saved.");
  await page.reload();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Backend developer internship",
  );
  await expect(page.getByLabel("School / institution")).toHaveValue(
    "Synthetic University",
  );
  await expect(page.getByLabel("Company", { exact: true })).toHaveValue(
    "Synthetic Labs",
  );
  await expect(page.getByLabel("Project name")).toHaveValue("Career Explorer");
  await expect(page.getByLabel("Graduation year")).toHaveValue("2026");
  await page.getByLabel("Position", { exact: true }).fill("Junior Engineer");
  await page.getByRole("button", { name: "Remove project 1" }).click();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Profile saved." })).toContainText("Profile saved.");
  await page.reload();
  await expect(page.getByLabel("Position", { exact: true })).toHaveValue(
    "Junior Engineer",
  );
  await expect(page.getByLabel("Project name")).toHaveCount(0);
  // Simulate a stale profile version: the form must retain unsaved edits
  // instead of silently overwriting another session.
  await page.route("**/api/v1/students/me/profile", async (route) => {
    if (route.request().method() === "PATCH")
      await route.fulfill({
        status: 409,
        json: { code: "PROFILE_VERSION_CONFLICT" },
      });
    else await route.continue();
  });
  await page
    .getByLabel("Headline", { exact: true })
    .fill("Unsaved conflict edit");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("alert")).toContainText("another session");
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Unsaved conflict edit",
  );
  await page.unroute("**/api/v1/students/me/profile");
  await page.getByRole("link", { name: "My CVs & AI", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No CVs yet." }),
  ).toBeVisible();
  let cvUploadRequests = 0;
  await page.route("**/api/v1/students/me/cvs", async (route) => {
    if (route.request().method() === "POST") cvUploadRequests += 1;
    await route.continue();
  });
  await page.getByLabel("CV document").setInputFiles({
    name: "wrong.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("invalid document"),
  });
  await page.getByRole("button", { name: "Upload CV", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Choose a PDF or DOCX file.",
  );
  expect(cvUploadRequests).toBe(0);
  const bytes = await readFile("../api/test/fixtures/analysis-readable.pdf");
  await page.getByLabel("CV document").setInputFiles({
    name: "synthetic-journey.pdf",
    mimeType: "application/pdf",
    buffer: bytes,
  });
  await expect(page.getByRole("button", { name: "Upload CV" })).toBeEnabled();
  await page.getByRole("button", { name: "Upload CV" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "CV uploaded." }),
  ).toBeVisible();
  expect(cvUploadRequests).toBe(1);
  const downloadWait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await downloadWait).suggestedFilename()).toBe(
    "synthetic-journey.pdf",
  );
  await expect(page.getByRole("checkbox").first()).not.toBeChecked();
  await page.getByRole("button", { name: "Analyze CV", exact: true }).click();
  await expect(page).toHaveURL(/analysisId=/);
  if (process.env.E2E_ANALYSIS_WORKER_ENABLED === "1") {
    await expect(
      page.getByText("Analysis completed", { exact: true }),
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByText("python", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page
        .locator('dl[aria-label="Analysis details"]')
        .getByText("mock", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText("Analysis completed", { exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: "test-results/student-cv-analysis.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 375, height: 812 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.setViewportSize({ width: 1440, height: 1000 });
  } else {
    await expect(
      page.getByText(/Analysis queued|Analyzing your CV/),
    ).toBeVisible();
  }
  await page
    .getByRole("button", { name: "Delete synthetic-journey.pdf", exact: true })
    .click();
  await page.getByRole("button", { name: "Keep CV" }).click();
  await expect(
    page.getByText("synthetic-journey.pdf", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Delete synthetic-journey.pdf", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "CV deleted." }),
  ).toBeVisible();
  await expect(
    page.getByText("synthetic-journey.pdf", { exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Find jobs", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "View job" }).first(),
  ).toBeVisible();
  await page.getByRole("link", { name: "My profile", exact: true }).click();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue(
    "Backend developer internship",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/student");
  await expect(page).toHaveURL(/\/sign-in\?workspace=student/i);
});

test("registration has public roles only and Employer intent is preserved", async ({
  page,
}) => {
  await page.goto("/register?role=EMPLOYER");
  await expect(
    page.getByRole("radio", { name: "Employer", exact: true }),
  ).toBeChecked();
  await expect(page.getByRole("radio")).toHaveCount(2);
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/workspace=EMPLOYER/);
});

test("public pages fit a 375px viewport with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/register", "/jobs", "/sign-in"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
