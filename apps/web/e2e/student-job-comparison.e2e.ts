import { expect, test, type Page } from "@playwright/test";

const JOB_1 = "10000000-0000-4000-8000-000000000001";
const JOB_2 = "10000000-0000-4000-8000-000000000002";

async function loginStudent(
  page: Page,
  email = "student.alex@careermatch.local",
) {
  await page.goto("/student?auth=login");
  await page.locator('input[type="email"]').fill(email);
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("Password123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible({
    timeout: 15000,
  });
}

test("Student selects jobs across Saved Jobs and Recommendations, compares side by side, and runs AI ranking", async ({
  page,
}) => {
  await page.route("**/api/v1/saved-jobs?*", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: JOB_1,
            title: "Backend Intern",
            location: "Da Nang",
            workMode: "HYBRID",
            savedAt: "2026-12-01T00:00:00.000Z",
            company: {
              id: "company-1",
              name: "Acme Cloud",
              location: "Da Nang",
            },
          },
        ],
        meta: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
      },
    }),
  );

  await page.route("**/api/v1/students/me/recommendations?*", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: JOB_2,
            title: "Frontend Intern",
            description: "Build modern React interfaces.",
            location: "Ho Chi Minh City",
            workMode: "REMOTE",
            publishedAt: "2026-12-02T00:00:00.000Z",
            company: {
              id: "company-2",
              name: "Pixel Labs",
              location: "Ho Chi Minh City",
            },
            category: { id: "cat-fe", name: "Frontend" },
            skills: [
              { skill: { id: "s-react", name: "React" }, required: true },
            ],
            rank: 1,
            match: {
              score: 74,
              skillScore: 74,
              semanticScore: null,
              matchedSkills: ["React"],
              missingSkills: ["Figma"],
              explanation: "Matched React.",
              engineVersion: "rule-based-v1",
              advisoryOnly: true,
            },
          },
        ],
        meta: { page: 1, pageSize: 9, total: 1, totalPages: 1 },
        profileStatus: "READY",
      },
    }),
  );

  await page.route("**/api/v1/saved-jobs/*/status", (route) =>
    route.fulfill({ json: { isSaved: false } }),
  );

  await page.route("**/api/v1/students/me/jobs/compare", (route) =>
    route.fulfill({
      json: {
        profileStatus: "READY",
        hasCareerGoal: true,
        jobs: [
          {
            id: JOB_1,
            title: "Backend Intern",
            description: "Build NestJS APIs.",
            location: "Da Nang",
            workMode: "HYBRID",
            employmentType: "INTERNSHIP",
            salary: "8M - 12M VND",
            experienceLevel: "INTERN",
            requirements: "TypeScript, Node.js, PostgreSQL",
            benefits: "Mentorship and lunch allowance",
            publishedAt: "2026-12-01T00:00:00.000Z",
            company: {
              id: "company-1",
              name: "Acme Cloud",
              location: "Da Nang",
              industry: "Software",
              logoUrl: null,
              verificationStatus: "VERIFIED",
            },
            category: { id: "cat-be", name: "Backend" },
            skills: [
              { skill: { id: "s-ts", name: "TypeScript" }, required: true },
            ],
            match: {
              score: 86,
              skillScore: 86,
              semanticScore: 84,
              matchedSkills: ["TypeScript", "Node.js"],
              missingSkills: ["PostgreSQL"],
              explanation: "Strong backend overlap.",
              engineVersion: "hybrid-v1",
              advisoryOnly: true,
            },
            isSaved: true,
          },
          {
            id: JOB_2,
            title: "Frontend Intern",
            description: "Build modern React interfaces.",
            location: "Ho Chi Minh City",
            workMode: "REMOTE",
            employmentType: "INTERNSHIP",
            salary: null,
            experienceLevel: "INTERN",
            requirements: "React, TypeScript, Figma",
            benefits: "Flexible remote hours",
            publishedAt: "2026-12-02T00:00:00.000Z",
            company: {
              id: "company-2",
              name: "Pixel Labs",
              location: "Ho Chi Minh City",
              industry: "Design Tech",
              logoUrl: null,
              verificationStatus: "VERIFIED",
            },
            category: { id: "cat-fe", name: "Frontend" },
            skills: [
              { skill: { id: "s-react", name: "React" }, required: true },
            ],
            match: {
              score: 74,
              skillScore: 74,
              semanticScore: 70,
              matchedSkills: ["React"],
              missingSkills: ["Figma"],
              explanation: "Good React alignment.",
              engineVersion: "hybrid-v1",
              advisoryOnly: true,
            },
            isSaved: false,
          },
        ],
      },
    }),
  );

  await page.route("**/api/v1/students/me/jobs/compare/ai-advice", (route) =>
    route.fulfill({
      json: {
        summary: "Backend Intern aligns closest with your backend career goal.",
        recommendedOrder: [
          {
            jobId: JOB_1,
            rank: 1,
            reason: "Higher match score (86%) and transparent salary.",
          },
          {
            jobId: JOB_2,
            rank: 2,
            reason: "Good remote option with solid React overlap.",
          },
        ],
        jobAnalyses: [
          {
            jobId: JOB_1,
            pros: ["Transparent salary: 8M - 12M VND", "Matches TypeScript"],
            cons: ["Missing PostgreSQL"],
            careerGoalAlignment: "Strong match with your backend goal.",
          },
          {
            jobId: JOB_2,
            pros: ["Remote work mode"],
            cons: ["Salary not listed"],
            careerGoalAlignment: "Secondary frontend-focused option.",
          },
        ],
        decisionTip: "Apply to Backend Intern first and review PostgreSQL.",
        provider: "mock",
        model: "mock-advisor-v1",
        advisoryOnly: true,
      },
    }),
  );

  await loginStudent(page);

  // Select 1st job from Saved Jobs
  await page.goto("/student?section=saved-jobs");
  await expect(page.getByText("Backend Intern")).toBeVisible();
  await page.getByRole("button", { name: "Compare" }).first().click();
  await expect(page.getByLabel("Job comparison tray")).toBeVisible();

  // Select 2nd job from AI Recommendations
  await page.goto("/student?section=recommendations");
  await expect(page.getByText("Frontend Intern")).toBeVisible();
  await page.getByRole("button", { name: "Compare" }).first().click();

  // Navigate to comparison page via tray
  await page.getByRole("button", { name: "Compare now" }).click();
  await expect(page).toHaveURL(/section=compare/);
  await expect(page.getByText("8M - 12M VND")).toBeVisible();
  await expect(page.getByText("86%")).toBeVisible();
  await expect(page.getByText("74%")).toBeVisible();

  // Trigger AI comparison analysis
  await page.getByRole("button", { name: "Analyze & Rank with AI" }).click();
  await expect(
    page.getByText("Backend Intern aligns closest with your backend career goal."),
  ).toBeVisible();
  await expect(
    page.getByText("Apply to Backend Intern first and review PostgreSQL."),
  ).toBeVisible();
});
