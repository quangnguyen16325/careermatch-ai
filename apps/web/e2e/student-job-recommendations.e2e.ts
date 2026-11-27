import { expect, test, type Page } from "@playwright/test";

type RecommendationStatus = "PROFILE_MISSING" | "SKILLS_MISSING" | "READY";

function recommendation(
  id: string,
  title: string,
  score: number,
  rank: number,
) {
  return {
    id,
    title,
    description: "Build reliable services with a collaborative team.",
    location: "Ho Chi Minh City",
    workMode: "HYBRID",
    publishedAt: "2026-01-01T00:00:00.000Z",
    company: { name: "Example Labs", location: "Ho Chi Minh City" },
    category: { id: "category-engineering", name: "Engineering" },
    skills: [
      {
        skill: { id: "skill-python", name: "Python" },
        required: true,
      },
    ],
    rank,
    match: {
      score,
      skillScore: score,
      semanticScore: null,
      matchedSkills: ["Python"],
      missingSkills: ["Docker"],
      explanation:
        "Matched 1 of 2 required skills. Missing required skills: Docker.",
      engineVersion: "rule-based-v1",
      advisoryOnly: true,
    },
  };
}

function result(
  data: ReturnType<typeof recommendation>[],
  profileStatus: RecommendationStatus = "READY",
) {
  return {
    data,
    meta: {
      page: 1,
      pageSize: 9,
      total: data.length,
      totalPages: data.length ? 1 : 0,
    },
    profileStatus,
  };
}

async function loginStudent(page: Page, email = "student.alex@careermatch.local") {
  await page.goto("/student?auth=login");
  await page
    .locator('input[type="email"]')
    .fill(email);
  await page
    .locator('input[autocomplete="current-password"]')
    .fill("Password123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/student$/);
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible({
    timeout: 15000,
  });
}

async function stubSavedJobStatus(page: Page) {
  await page.route("**/api/v1/saved-jobs/*/status", (route) =>
    route.fulfill({ json: { isSaved: false } }),
  );
}

test("Student sees ranked advisory scores, skill evidence, and explanations responsively", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/students/me/recommendations?*", (route) =>
    route.fulfill({
      json: result([
        recommendation("job-lower", "Platform Engineer", 62, 1),
        recommendation("job-higher", "Backend Engineer", 91, 2),
      ]),
    }),
  );
  await stubSavedJobStatus(page);
  await loginStudent(page);
  await page.goto("/student?section=recommendations");

  await expect(
    page.getByRole("heading", { name: "Recommended jobs" }),
  ).toBeVisible();
  const cards = page.locator("article");
  await expect(cards.locator("h3")).toHaveText([
    "Backend Engineer",
    "Platform Engineer",
  ]);
  await expect(
    page.getByText("Advisory match score", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByLabel("Advisory match score 91%")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Matched skills" }).first(),
  ).toBeVisible();
  await expect(page.getByText("Python", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Missing required skills" }).first(),
  ).toBeVisible();
  await expect(page.getByText("Docker", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Match explanation" }).first(),
  ).toBeVisible();
  await expect(
    page
      .getByText("not a hiring decision or employment guarantee", {
        exact: false,
      })
      .first(),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("Student sees distinct missing-profile, missing-skills, and no-jobs states", async ({
  page,
}) => {
  await stubSavedJobStatus(page);
  let response = result([], "PROFILE_MISSING");
  await page.route("**/api/v1/students/me/recommendations?*", (route) =>
    route.fulfill({ json: response }),
  );
  await loginStudent(page);
  await page.goto("/student?section=recommendations");
  await expect(
    page.getByRole("heading", {
      name: "Complete your profile to see recommendations",
    }),
  ).toBeVisible();

  response = result([], "SKILLS_MISSING");
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Add confirmed skills to get recommendations",
    }),
  ).toBeVisible();

  response = result([]);
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "No published jobs to compare right now",
    }),
  ).toBeVisible();
});

test("Student sees loading and can retry a recommendation API failure", async ({
  page,
}) => {
  await stubSavedJobStatus(page);
  let releaseRequest!: () => void;
  const requestGate = new Promise<void>((resolve) => {
    releaseRequest = resolve;
  });
  let attempts = 0;
  await page.route("**/api/v1/students/me/recommendations?*", async (route) => {
    attempts += 1;
    if (attempts === 1) {
      await requestGate;
      await route.fulfill({
        status: 503,
        json: {
          statusCode: 503,
          code: "AI_TIMEOUT",
          message: "Recommendations are temporarily unavailable.",
        },
      });
      return;
    }
    await route.fulfill({ json: result([]) });
  });
  await loginStudent(page);
  const navigation = page.goto("/student?section=recommendations");
  await expect(page.getByRole("status")).toContainText(
    "Loading recommendations",
  );
  releaseRequest();
  await navigation;
  await expect(page.getByRole("alert")).toContainText(
    "Recommendations are temporarily unavailable.",
  );

  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", {
      name: "No published jobs to compare right now",
    }),
  ).toBeVisible();
  expect(attempts).toBe(2);
});


test("Seeded Student receives live skill gaps for published jobs", async ({ page }) => {
  await loginStudent(page, "student.baole@careermatch.local");
  await page.goto("/student?section=recommendations");
  const card = (name: string) => page.getByRole("article").filter({
    has: page.getByRole("heading", { name, exact: true }),
  });
  const fullstack = card("Full-stack Web Developer Trainee");
  await expect(fullstack.getByLabel("Advisory match score 92%")).toBeVisible();
  await expect(fullstack.getByText("No required skill gaps were reported.")).toBeVisible();
  const backend = card("Backend Developer Intern");
  await expect(backend.getByLabel("Advisory match score 45%")).toBeVisible();
  await expect(backend.getByText("postgresql", { exact: true })).toBeVisible();
  await expect(backend.getByText(/Matched 3 of 6 required skills/)).toBeVisible();
  await expect(card("AI Engineering Intern")).toHaveCount(0);
  await expect(card("Junior Cloud Infrastructure Associate")).toHaveCount(0);
});
