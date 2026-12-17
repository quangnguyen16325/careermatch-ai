import { expect, test, type Page } from "@playwright/test";

async function loginAsSeededStudent(page: Page) {
  await page.goto("/");
  const login = await page.evaluate(async () => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "student.alex@careermatch.local",
        password: "Password123!",
      }),
    });
    if (!response.ok) throw new Error(`Student login failed: ${response.status}`);
    return response.json() as Promise<{ accessToken: string }>;
  });
  expect(login.accessToken).toBeTruthy();
}

test("Student edits catalog skills, saves confirmed levels and reloads them", async ({ page }) => {
  await loginAsSeededStudent(page);
  await page.goto("/student");
  await expect(page.getByRole("heading", { name: "My profile" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Skill editor" })).toBeVisible();

  // These seeded skills may already exist. Remove them from the draft first so
  // repeated runs can still exercise catalog adds without changing the server.
  for (const name of ["React", "TypeScript"]) {
    const remove = page.getByRole("button", { name: `Remove ${name}`, exact: true });
    if (await remove.count()) await remove.click();
  }
  const search = page.getByRole("searchbox", { name: "Search skills" });

  let releaseReact!: () => void;
  const reactReleased = new Promise<void>((resolve) => { releaseReact = resolve; });
  let markReactStarted!: () => void;
  const reactStarted = new Promise<void>((resolve) => { markReactStarted = resolve; });
  await page.route("**/api/v1/skills?*", async (route) => {
    if (new URL(route.request().url()).searchParams.get("search") === "React") {
      markReactStarted();
      await reactReleased;
    }
    await route.continue();
  });
  await search.fill("React");
  await reactStarted;
  await search.fill("TypeScript");
  await page.getByRole("button", { name: "Add TypeScript", exact: true }).waitFor();
  const staleReactResponse = page.waitForResponse((response) =>
    response.url().includes("/skills?") && new URL(response.url()).searchParams.get("search") === "React",
  );
  releaseReact();
  await staleReactResponse;
  await expect(page.getByRole("button", { name: "Add React", exact: true })).toHaveCount(0);
  await page.unroute("**/api/v1/skills?*");

  await search.fill("React");
  await page.getByRole("button", { name: "Add React", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add React", exact: true }).click();
  await page.getByLabel("Proficiency for React").selectOption("3");

  await search.fill("TypeScript");
  await page.getByRole("button", { name: "Add TypeScript", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add TypeScript", exact: true }).click();

  await search.fill("React");
  const alreadyAdded = page.getByRole("button", { name: "React already added" });
  await expect(alreadyAdded).toBeDisabled();

  const saveResponse = page.waitForResponse((response) =>
    response.url().endsWith("/students/me/skills") &&
    response.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  expect((await saveResponse).ok()).toBe(true);
  await expect(page.locator("#student-skill-editor").getByRole("status")).toContainText("Skills saved.");

  await page.reload();
  await expect(page.getByLabel("Proficiency for React")).toHaveValue("3");
  await expect(page.getByRole("region", { name: "Confirmed skills" }).getByText("React", { exact: false })).toContainText(/Lv 3|Level 3/);
  await expect(page.getByText("TypeScript", { exact: true }).first()).toBeVisible();

  await search.fill("Python");
  await page.getByRole("button", { name: "Add Python", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add Python", exact: true }).click();
  await page.getByRole("button", { name: "Cancel changes", exact: true }).click();
  await expect(page.getByLabel("Proficiency for Python")).toHaveCount(0);

  await page.getByRole("button", { name: "Remove TypeScript", exact: true }).click();
  const removeResponse = page.waitForResponse((response) =>
    response.url().endsWith("/students/me/skills") &&
    response.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  expect((await removeResponse).ok()).toBe(true);
  await page.reload();
  await expect(page.getByText("TypeScript", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Proficiency for React")).toHaveValue("3");
  await expect(page.getByRole("region", { name: "Confirmed skills" }).getByText("React", { exact: false })).toContainText(/Lv 3|Level 3/);
});

test("skill version conflict keeps the draft and waits for explicit review", async ({ page }) => {
  await loginAsSeededStudent(page);
  await page.goto("/student");
  const search = page.getByRole("searchbox", { name: "Search skills" });
  await search.fill("Python");
  await page.getByRole("button", { name: "Add Python", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add Python", exact: true }).click();

  let putCount = 0;
  await page.route("**/api/v1/students/me/skills", async (route) => {
    putCount += 1;
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ code: "PROFILE_VERSION_CONFLICT", message: "Profile changed." }),
    });
  });

  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Review the latest saved profile" })).toBeVisible();
  await expect(page.getByLabel("Proficiency for Python")).toBeVisible();
  await expect(page.getByRole("region", { name: "Confirmed skills" }).getByText("Python", { exact: true })).toHaveCount(0);
  expect(putCount).toBe(1);

  await page.getByRole("button", { name: "Continue with my draft", exact: true }).click();
  await page.unroute("**/api/v1/students/me/skills");
  const retry = page.waitForResponse((response) =>
    response.url().endsWith("/students/me/skills") && response.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  expect((await retry).ok()).toBe(true);
  await expect(page.locator("#student-skill-editor").getByRole("status")).toContainText("Skills saved.");

  await page.getByRole("button", { name: "Remove Python", exact: true }).click();
  const cleanup = page.waitForResponse((response) =>
    response.url().endsWith("/students/me/skills") && response.request().method() === "PUT",
  );
  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  expect((await cleanup).ok()).toBe(true);
});

for (const dirty of [false, true]) {
  test(`skills conflict refresh protects ${dirty ? "dirty" : "pristine"} profile details`, async ({ page }) => {
    await loginAsSeededStudent(page);
    await page.goto("/student");
    const headline = page.getByLabel("Headline", { exact: true });
    await expect(headline).toBeVisible();
    if (dirty) await headline.fill("My unsaved draft");
    await page.route("**/api/v1/students/me/profile", async route => {
      const response = await route.fetch();
      const profile = await response.json();
      await route.fulfill({ response, json: { ...profile, headline: "Changed in another tab", version: profile.version + 1 } });
    });
    await page.route("**/api/v1/students/me/skills", route => route.fulfill({
      status: 409, contentType: "application/json", body: JSON.stringify({ code: "PROFILE_VERSION_CONFLICT" }),
    }));
    await page.getByLabel("Proficiency for React").selectOption("4");
    await page.getByRole("button", { name: "Save skills", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Review the latest saved profile" })).toBeVisible();
    await expect(headline).toHaveValue(dirty ? "My unsaved draft" : "Changed in another tab");
    await expect(page.getByRole("button", { name: "Save profile", exact: true })).toBeDisabled();
    if (dirty) {
      await page.getByRole("button", { name: "Reset changes", exact: true }).click();
      await expect(headline).toHaveValue("Changed in another tab");
      await expect(page.getByRole("button", { name: "Save profile", exact: true })).toBeDisabled();
    }
  });
}

test("profile edits typed during a pending skill save are preserved", async ({ page }) => {
  await loginAsSeededStudent(page);
  await page.goto("/student");
  const level = page.getByLabel("Proficiency for React");
  await expect(level).toBeVisible();
  await level.selectOption((await level.inputValue()) === "4" ? "3" : "4");
  let release!: () => void, started!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const entered = new Promise<void>(resolve => { started = resolve; });
  await page.route("**/api/v1/students/me/skills", async route => {
    started();
    await gate;
    await route.continue();
  });
  await page.getByRole("button", { name: "Save skills", exact: true }).click();
  await entered;
  await page.getByLabel("Headline", { exact: true }).fill("Typed while skills save was pending");
  const response = page.waitForResponse(r => r.url().endsWith("/students/me/skills") && r.request().method() === "PUT");
  release();
  expect((await response).ok()).toBe(true);
  await expect(page.getByText("Skills saved.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue("Typed while skills save was pending");
});
