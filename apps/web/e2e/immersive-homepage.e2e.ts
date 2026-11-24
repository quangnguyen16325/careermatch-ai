import { test, expect } from "@playwright/test";

test("product homepage preserves working application entry points", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Your next chapter.Already in you.",
  );
  const routes = [
    ["Sign in", "/sign-in.html"],
    ["Build your profile", "/student.html"],
    ["Browse jobs", "/jobs.html"],
    ["Create an account", "/register.html"],
    ["Post a role", "/employer.html"],
    ["Open Student workspace", "/student.html"],
    ["Open Employer workspace", "/employer.html"],
    ["Open Admin workspace", "/admin.html"],
  ] as const;
  for (const [name, href] of routes)
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute(
      "href",
      href,
    );
  await expect(
    page.getByText("Illustrative product preview", { exact: false }),
  ).toBeVisible();
  await page.screenshot({
    animations: "disabled",
    path: "test-results/product-home-desktop.png",
  });
  expect(errors).toEqual([]);
});

test("desktop scrolling advances the CV, evidence and opportunity chapters", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const scene = page.getByTestId("story-scene");
  for (const phase of [0, 1, 2]) {
    await page
      .locator(`[data-chapter="${phase}"]`)
      .evaluate((element) =>
        element.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    await expect(scene).toHaveAttribute("data-phase", String(phase));
    await expect(
      page
        .getByRole("group", { name: "Explore the product preview" })
        .getByRole("button", { pressed: true }),
    ).toHaveCount(1);
  }
  await expect
    .poll(() =>
      scene
        .locator(".scene-job")
        .evaluate((element) => getComputedStyle(element).opacity),
    )
    .toBe("1");
  await page.screenshot({
    animations: "disabled",
    path: "test-results/product-home-story.png",
  });
});

test("preview is keyboard operable and never sends illustrative data to an API", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/"))
      apiCalls.push(request.url());
  });
  await page.goto("/");
  const controls = page.getByRole("group", {
    name: "Explore the product preview",
  });
  const skillButton = controls.getByRole("button", { name: "02 Your skills" });
  await skillButton.focus();
  await skillButton.press("Enter");
  await expect(skillButton).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("story-scene")).toHaveAttribute(
    "data-phase",
    "1",
  );
  await expect(page.getByRole("status")).toHaveText(
    "See the skills behind the words.",
  );
  await controls.getByRole("button", { name: "03 Your next role" }).click();
  await expect(page.getByTestId("story-scene")).toHaveAttribute(
    "data-phase",
    "2",
  );
  expect(
    await page
      .locator(".product-story-sticky")
      .evaluate((element) => getComputedStyle(element).position),
  ).toBe("relative");
  expect(
    await page
      .locator(".product-scene--story .cv-sheet--front")
      .evaluate((element) => getComputedStyle(element).transitionDuration),
  ).toBe("0s");
  expect(apiCalls).toEqual([]);
});

test("motion preference changes detach scroll motion and keep the preview usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page
    .locator('[data-chapter="1"]')
    .evaluate((element) =>
      element.scrollIntoView({ block: "center", behavior: "instant" }),
    );
  await expect(page.getByTestId("story-scene")).toHaveAttribute(
    "data-phase",
    "1",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      page
        .locator(".product-home")
        .evaluate((element) =>
          (element as HTMLElement).style.getPropertyValue("--hero-scroll"),
        ),
    )
    .toBe("");
  await page.getByRole("button", { name: "01 Your CV" }).click();
  await expect(page.getByTestId("story-scene")).toHaveAttribute(
    "data-phase",
    "0",
  );
});

test("mobile, tablet and landscape layouts keep controls and entry points available", async ({
  page,
}) => {
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 812, height: 375 },
    { width: 768, height: 1024 },
    { width: 320, height: 740 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "Build your profile", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "03 Your next role" }).click();
    await expect(page.getByTestId("story-scene")).toHaveAttribute(
      "data-phase",
      "2",
    );
    if (viewport.width === 375) {
      await page.screenshot({
        animations: "disabled",
        path: "test-results/product-home-mobile-story.png",
      });
      await page.goto("/");
      await page.screenshot({
        animations: "disabled",
        path: "test-results/product-home-mobile.png",
      });
    }
  }
});
