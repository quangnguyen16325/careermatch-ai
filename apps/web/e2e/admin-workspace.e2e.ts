import { test, expect, type Page } from "@playwright/test";

const accounts = {
  admin: "admin@careermatch.local",
  employer: "recruiter.techcorp@careermatch.local",
  student: "student.alex@careermatch.local",
};

async function login(page: Page, role: keyof typeof accounts) {
  await page.goto("/");
  const result = await page.evaluate(async (email) => {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "Password123!" }),
    });
    if (!response.ok) throw new Error(`Login failed: ${response.status}`);
    return response.json() as Promise<{ accessToken: string }>;
  }, accounts[role]);
  return result.accessToken;
}

async function noOverflow(page: Page) {
  const diagnostics = await page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const documentWidth = document.documentElement.scrollWidth;
    const bodyWidth = document.body.scrollWidth;
    const elementsOutsideViewport = Array.from(document.body.querySelectorAll("*"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tagName: element.tagName.toLowerCase(),
          className: element.getAttribute("class") ?? "",
          rect: {
            x: rect.x,
            y: rect.y,
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          },
        };
      })
      .filter(({ rect }) => rect.width > 0 && (rect.left < 0 || rect.right > viewportWidth))
      .slice(0, 15);

    return {
      viewportWidth,
      documentWidth,
      bodyWidth,
      elementsOutsideViewport,
      hasOverflow: documentWidth > viewportWidth || bodyWidth > viewportWidth,
    };
  });

  if (diagnostics.hasOverflow) {
    console.error("Horizontal overflow diagnostics:", JSON.stringify(diagnostics, null, 2));
  }

  expect(diagnostics.documentWidth <= diagnostics.viewportWidth).toBe(true);
}

test("admin dashboard renders platform metrics and handles responsive viewport", async ({ page }) => {
  await login(page, "admin");
  await page.goto("/admin.html");

  // Verify dashboard header and platform summary metrics
  await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Platform operations")).toBeVisible();

  const platformStats = page.getByRole("region", { name: "Platform statistics" });
  await expect(platformStats).toBeVisible();
  await expect(platformStats.getByText("Total users")).toBeVisible();
  await expect(
    platformStats.getByRole("button", { name: /Published jobs/ }),
  ).toBeVisible();

  // Test responsive layout on mobile viewport
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow(page);
});

test("admin section switcher seamlessly navigates between administrative views", async ({ page }) => {
  await login(page, "admin");
  await page.goto("/admin.html");

  const nav = page.getByRole("group", { name: "Admin sections" });
  await expect(nav).toBeVisible();

  // Navigate to Job moderation
  await nav.getByRole("button", { name: "Job moderation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Job moderation", exact: true })).toBeVisible();

  // Navigate to Company verification
  await nav.getByRole("button", { name: "Company verification", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Company verification queue", exact: true })).toBeVisible();

  // Navigate to Skills catalog
  await nav.getByRole("button", { name: "Skills", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Skills", exact: true })).toBeVisible();

  // Return to Dashboard
  await nav.getByRole("button", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
});
