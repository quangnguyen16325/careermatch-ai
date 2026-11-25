import { test, expect } from "@playwright/test";

const categoryId = "a3f1c27e-58b6-4c7d-9a11-6f24b0c83d52";
const pythonSkillId = "b4e2d18f-63c7-4d8e-8b22-7a35c1d94e63";
const dockerSkillId = "c5f3e29a-74d8-4e9f-9c33-8b46d2ea5f74";

function job(id: string, title: string) {
  return {
    id,
    title,
    description: "Build reliable products with a collaborative engineering team.",
    location: "Ho Chi Minh City",
    workMode: "HYBRID",
    employmentType: "FULL_TIME",
    experienceLevel: "MID_LEVEL",
    company: { id: "company-1", name: "Example Labs", location: "Ho Chi Minh City" },
    category: { id: categoryId, name: "Engineering" },
    skills: [],
  };
}

test("Student searches, filters, paginates, and retains applied job criteria", async ({ page }) => {
  const requests: URLSearchParams[] = [];
  await page.route("**/api/v1/categories", (route) =>
    route.fulfill({ json: [{ id: categoryId, name: "Engineering" }] }),
  );
  await page.route("**/api/v1/skills?limit=100", (route) =>
    route.fulfill({ json: [{ id: pythonSkillId, name: "Python" }, { id: dockerSkillId, name: "Docker" }] }),
  );
  await page.route("**/api/v1/jobs?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(params);
    const pageNumber = Number(params.get("page") ?? "1");
    const hasSearch = params.get("search") === "backend";
    await route.fulfill({
      json: {
        data: [job(`job-${pageNumber}`, pageNumber === 1 ? "Backend Engineer" : "Platform Engineer")],
        meta: { page: pageNumber, pageSize: 9, total: hasSearch ? 18 : 2, totalPages: hasSearch ? 2 : 1 },
      },
    });
  });

  await page.goto("/student?auth=login");
  await page.locator('input[type="email"]').fill("student.alex@careermatch.local");
  await page.locator('input[autocomplete="current-password"]').fill("Password123!");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/student$/);
  // The redirect starts a new document; wait for its session check to finish
  // before navigating again, rather than aborting an in-flight refresh rotation.
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue("Alex Nguyen");
  await page.goto("/student?section=jobs");
  await expect(page.getByRole("heading", { name: "Find your next opportunity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Backend Engineer" })).toBeVisible();

  await page.getByLabel("Keywords").fill("  backend  ");
  await page.getByLabel("Location").fill("  Ho Chi Minh City ");
  await page.getByLabel("Work mode").selectOption("HYBRID");
  await page.getByLabel("Career category").selectOption(categoryId);
  await page.getByLabel("Skills").selectOption([pythonSkillId, dockerSkillId]);
  await page.getByRole("button", { name: "Search jobs" }).click();
  await expect(page.getByText("Category: Engineering")).toBeVisible();
  await expect(page.getByText("Skill: Python")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Backend Engineer" })).toBeVisible();

  let applied = requests.at(-1);
  expect(applied?.get("search")).toBe("backend");
  expect(applied?.get("location")).toBe("Ho Chi Minh City");
  expect(applied?.get("workMode")).toBe("HYBRID");
  expect(applied?.get("categoryId")).toBe(categoryId);
  expect(applied?.get("skillIds")).toBe(`${pythonSkillId},${dockerSkillId}`);
  expect(applied?.get("page")).toBe("1");
  await expect(page).toHaveURL(/search=backend/);

  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Platform Engineer" })).toBeVisible();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  applied = requests.at(-1);
  expect(applied?.get("page")).toBe("2");
  expect(applied?.get("search")).toBe("backend");
  expect(applied?.get("categoryId")).toBe(categoryId);
  expect(applied?.get("skillIds")).toBe(`${pythonSkillId},${dockerSkillId}`);
  await expect(page).toHaveURL(/page=2/);

  await page.getByLabel("Location").fill("Da Nang");
  await page.getByRole("button", { name: "Search jobs" }).click();
  await expect(page.getByText("Page 1 of 2")).toBeVisible();
  applied = requests.at(-1);
  expect(applied?.get("page")).toBe("1");
  expect(applied?.get("location")).toBe("Da Nang");
  expect(applied?.get("workMode")).toBe("HYBRID");

  await page.getByRole("button", { name: "Clear all filters" }).click();
  await expect(page.getByRole("heading", { name: "Backend Engineer" })).toBeVisible();
  applied = requests.at(-1);
  expect(applied?.get("page")).toBe("1");
  expect(applied?.has("search")).toBe(false);
  expect(applied?.has("location")).toBe(false);
  expect(applied?.has("workMode")).toBe(false);
  expect(applied?.has("categoryId")).toBe(false);
  expect(applied?.has("skillIds")).toBe(false);
});
