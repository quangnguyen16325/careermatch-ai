import { test, expect } from "@playwright/test";

test("legacy routes preserve complete queries and recovery fragments", async ({
  page,
  request,
}) => {
  const query =
    "?workspace=STUDENT&returnTo=%2Fstudent%3Fsection%3Dcvs&note=what?next";
  const response = await request.get("/sign-in.html" + query, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(301);
  expect(response.headers().location).toBe("/sign-in" + query);
  const index = await request.get("/index.html?from=demo", { maxRedirects: 0 });
  expect(index.status()).toBe(301);
  expect(index.headers().location).toBe("/?from=demo");
  await page.goto("/reset-password.html#token=" + "a".repeat(43));
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();
});

test("mobile menu closes with Escape or navigation and FAQ remains usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  const faq = nav.getByRole("link", { name: "FAQ", exact: true });
  await faq.focus();
  await faq.press("Escape");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(menu).toBeFocused();
  await menu.click();
  await faq.click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#faq$/);
  await page.getByText("Can I delete my CV?", { exact: true }).click();
  await expect(
    page.getByText("Full account erasure is not available", { exact: false }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("independent scene tilt resets on leaving either surface and reduced motion clears it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.evaluate(() => {
    const stages = document.querySelectorAll<HTMLElement>("[data-tilt-stage]");
    for (const stage of stages) {
      const box = stage.getBoundingClientRect();
      stage.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: box.left + box.width * 0.8,
          clientY: box.top + box.height * 0.2,
        }),
      );
    }
  });
  const stages = page.locator("[data-tilt-stage]");
  for (let index = 0; index < 2; index++)
    await expect
      .poll(() =>
        stages
          .nth(index)
          .evaluate((el) =>
            (el as HTMLElement).style.getPropertyValue("--tilt-y"),
          ),
      )
      .toBe("0.600");
  await page.evaluate(() => {
    const [a, b] = document.querySelectorAll<HTMLElement>("[data-tilt-stage]");
    const box = b.getBoundingClientRect();
    b.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: box.left + box.width * 0.7,
        clientY: box.top + box.height * 0.7,
      }),
    );
    a.dispatchEvent(new PointerEvent("pointerleave"));
  });
  await expect
    .poll(() =>
      stages
        .first()
        .evaluate((el) =>
          (el as HTMLElement).style.getPropertyValue("--tilt-y"),
        ),
    )
    .toBe("0");
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (let index = 0; index < 2; index++)
    await expect
      .poll(() =>
        stages
          .nth(index)
          .evaluate((el) =>
            (el as HTMLElement).style.getPropertyValue("--tilt-y"),
          ),
      )
      .toBe("");
});
