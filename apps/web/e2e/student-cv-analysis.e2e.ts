import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Page, type Route } from "@playwright/test";

type AnalysisStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";

function analysisResponse(status: AnalysisStatus, cvId: string, id: string) {
  return {
    id,
    cvId,
    status,
    provider: "mock",
    model: "mock-keyword",
    modelVersion: null,
    promptVersion: "mock-keyword-v1",
    parserVersion: "fixture-parser-v1",
    result: status === "COMPLETED" ? {
      skills: [
        { name: "TypeScript", confidence: 0.91, evidence: "Built TypeScript services for a student project." },
        { name: "Mentoring", confidence: 0.76, evidence: "Supported two interns during their onboarding." },
      ],
      education: ["Bachelor of Software Engineering"],
      experience: ["Student developer, 2024–2025"],
      projects: [],
      certificates: [],
      careerGoal: "Backend engineering",
    } : null,
    catalogSkills: status === "COMPLETED" ? [
      { skillId: "00000000-0000-4000-8000-000000000057", name: "TypeScript", confidence: 0.91, evidence: "Built TypeScript services for a student project." },
    ] : [],
    errorCode: status === "FAILED" ? "CV_TEXT_UNREADABLE" : null,
    createdAt: "2026-11-25T10:00:00.000Z",
    startedAt: status === "QUEUED" ? null : "2026-11-25T10:00:03.000Z",
    completedAt: status === "COMPLETED" || status === "FAILED" ? "2026-11-25T10:00:12.000Z" : null,
  };
}

async function loginAsBao(page: Page) {
  await page.goto("/");
  const session = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "student.baole@careermatch.local", password: "Password123!" }),
    });
    if (!response.ok) throw new Error(`Seeded Student login failed (${response.status}).`);
    return response.json() as Promise<{ accessToken: string }>;
  });
  expect(session.accessToken).toBeTruthy();
}

test("Student reviews real API-shaped CV analysis states and extracted skills", async ({ page }) => {
  await loginAsBao(page);
  let responseStatus: AnalysisStatus = "QUEUED";
  let cvId = "";
  let analysisId = "00000000-0000-4000-8000-000000000057";

  await page.route("**/api/v1/students/me/cvs/*/analyses", async (route: Route) => {
    const url = new URL(route.request().url());
    cvId = url.pathname.split("/").at(-2) ?? "";
    await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify(analysisResponse("QUEUED", cvId, analysisId)) });
  });
  await page.route("**/api/v1/students/me/cvs/*/analyses/*", async (route: Route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(analysisResponse(responseStatus, cvId, analysisId)) });
  });

  await page.goto("/student?section=cvs");
  await expect(page.getByRole("heading", { name: "My CVs" })).toBeVisible();
  await expect(
    page.locator("#cv-file").or(page.locator(".cm-cv-document-item").first()),
  ).toBeAttached();
  if (!(await page.locator("#cv-file").count())) {
    await page.getByRole("button", { name: "Upload a CV", exact: true }).click();
  }
  const fileName = `cv-analysis-review-${randomUUID()}.pdf`;
  const bytes = await readFile("../api/test/fixtures/analysis-readable.pdf");
  await page.locator("#cv-file").setInputFiles({ name: fileName, mimeType: "application/pdf", buffer: bytes });
  await page.getByRole("button", { name: "Upload CV" }).click();
  await expect(page.getByRole("heading", { name: fileName })).toBeVisible();

  const cv = page.locator(".cm-cv-document-item").filter({ hasText: fileName });
  await cv.getByRole("button", { name: "Analyze CV" }).click();
  await expect(page.locator(".cm-analysis-status-badge")).toContainText("Waiting for analysis");
  await expect(page.getByText("The request is saved and waiting for a worker.")).toBeVisible();

  responseStatus = "PROCESSING";
  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.locator(".cm-analysis-status-badge")).toContainText("Analysis in progress");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", /exact progress is unavailable/);
  await expect(page.getByRole("progressbar")).not.toHaveAttribute("aria-valuenow", /.+/);

  responseStatus = "COMPLETED";
  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.locator(".cm-analysis-status-badge")).toContainText("Analysis completed");
  await expect(page.getByRole("heading", { name: "Extracted skills" })).toBeVisible();
  await expect(page.getByText("TypeScript", { exact: true })).toBeVisible();
  await expect(page.getByText("Mentoring", { exact: true })).toBeVisible();
  await expect(page.getByText("Matched skill")).toBeVisible();
  await expect(page.getByText("Extracted suggestion")).toBeVisible();
  await expect(page.getByText("do not change your saved skills until you explicitly confirm and add them.")).toBeVisible();

  await page.screenshot({ path: "test-results/student-cv-analysis-desktop.png", fullPage: true });
  for (const width of [1440, 1280, 820, 768, 600, 430, 390, 360]) {
    await page.setViewportSize({ width, height: 950 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `No horizontal overflow at ${width}px`).toBe(true);
  }
  await page.screenshot({ path: "test-results/student-cv-analysis-mobile.png", fullPage: true });

  responseStatus = "FAILED";
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Refresh status" }).click();
  await expect(page.locator(".cm-analysis-status-badge")).toContainText("Analysis could not finish");
  await expect(page.getByRole("alert").filter({ hasText: "CV_TEXT_UNREADABLE" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start a new analysis" })).toBeVisible();
});
